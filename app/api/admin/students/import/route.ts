import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { checkTenantQuota } from "@/lib/tenant";
import { hash } from "bcryptjs";
import { z } from "zod";

const rowSchema = z.object({
  fullName: z.string().trim().min(1, "fullName is required"),
  className: z.string().trim().min(1, "className is required"),
  sectionName: z.string().trim().min(1, "sectionName is required"),
  guardianPhoneNumber: z.string().trim().min(5, "guardianPhoneNumber is required"),
  admissionYear: z.number().int().min(1990).max(2100).optional(),
  classRoll: z.number().int().positive().nullable().optional(),
  fatherName: z.string().trim().optional(),
  motherName: z.string().trim().optional(),
  gender: z.string().trim().optional(),
  address: z.string().trim().optional(),
});

const bodySchema = z.object({
  rows: z.array(rowSchema).min(1, "No rows provided").max(200, "Max 200 students per import"),
});

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid CSV payload" },
        { status: 400 },
      );
    }

    const [school, currentStudentCount, classes, sections, currentYear] =
      await Promise.all([
        prisma.school.findUnique({
          where: { id: schoolId },
          select: { maxStudents: true },
        }),
        prisma.student.count({ where: { schoolId, deletedAt: null } }),
        prisma.class.findMany({ where: { schoolId, deletedAt: null } }),
        prisma.section.findMany({ where: { schoolId, deletedAt: null } }),
        prisma.studyYear.findFirst({ where: { schoolId, isCurrent: true } }),
      ]);

    if (!school) {
      return NextResponse.json({ error: "School not found" }, { status: 404 });
    }
    const quota = checkTenantQuota(
      currentStudentCount,
      school.maxStudents,
      parsed.data.rows.length,
    );
    if (!quota.ok) {
      return NextResponse.json({ error: quota.reason }, { status: 403 });
    }

    const classByName = new Map(
      classes.map((c) => [c.name.trim().toLowerCase(), c]),
    );
    const sectionLookup = new Map(
      sections.map((s) => [`${s.classId}:${s.name.trim().toLowerCase()}`, s]),
    );

    const defaultYear = new Date().getFullYear();
    const yearNextSeq = new Map<number, number>();

    const createdStudents: {
      id: string;
      studentIdNumber: string;
      fullName: string;
      className: string;
      sectionName: string;
      initialPassword: string;
    }[] = [];
    const errors: { row: number; fullName: string; error: string }[] = [];

    for (let i = 0; i < parsed.data.rows.length; i++) {
      const row = parsed.data.rows[i];
      const cls = classByName.get(row.className.toLowerCase());
      if (!cls) {
        errors.push({
          row: i + 1,
          fullName: row.fullName,
          error: `Class "${row.className}" not found`,
        });
        continue;
      }

      const sec = sectionLookup.get(
        `${cls.id}:${row.sectionName.toLowerCase()}`,
      );
      if (!sec) {
        errors.push({
          row: i + 1,
          fullName: row.fullName,
          error: `Section "${row.sectionName}" not found in ${cls.name}`,
        });
        continue;
      }

      const admissionYear = row.admissionYear ?? defaultYear;
      const yearPrefix = `STU-${admissionYear}`;

      let nextSeq = yearNextSeq.get(admissionYear);
      if (!nextSeq) {
        const lastStudent = await prisma.student.findFirst({
          where: { schoolId, studentIdNumber: { startsWith: yearPrefix } },
          orderBy: { studentIdNumber: "desc" },
          select: { studentIdNumber: true },
        });
        const lastSeq = lastStudent
          ? parseInt(lastStudent.studentIdNumber.split("-").pop() ?? "0", 10)
          : 0;
        nextSeq = lastSeq + 1;
      }

      const studentIdNumber = `${yearPrefix}-${String(nextSeq).padStart(4, "0")}`;
      yearNextSeq.set(admissionYear, nextSeq + 1);

      const initialPassword = studentIdNumber;
      const passwordHash = await hash(initialPassword, 10);

      const created = await prisma.student.create({
        data: {
          schoolId,
          fullName: row.fullName,
          classId: cls.id,
          sectionId: sec.id,
          guardianPhoneNumber: row.guardianPhoneNumber,
          admissionYear,
          studentIdNumber,
          passwordHash,
          classRoll: row.classRoll ?? null,
          fatherName: row.fatherName || null,
          motherName: row.motherName || null,
          gender: row.gender || null,
          address: row.address || null,
          yearId: currentYear?.id ?? null,
        },
      });

      createdStudents.push({
        id: created.id,
        studentIdNumber: created.studentIdNumber,
        fullName: created.fullName,
        className: cls.name,
        sectionName: sec.name,
        initialPassword,
      });
    }

    return NextResponse.json({
      createdCount: createdStudents.length,
      created: createdStudents,
      errors,
    });
  } catch (error) {
    console.error("POST /api/admin/students/import:", error);
    return NextResponse.json(
      { error: "Failed to import students" },
      { status: 500 },
    );
  }
}

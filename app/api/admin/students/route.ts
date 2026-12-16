import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { checkTenantQuota } from "@/lib/tenant";
import { omitPasswordHash } from "@/lib/utils";
import { hash } from "bcryptjs";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)),
    );
    const search = searchParams.get("search") ?? undefined;
    const classId = searchParams.get("classId") ?? undefined;
    const sectionId = searchParams.get("sectionId") ?? undefined;

    const where = {
      schoolId,
      deletedAt: null,
      ...(classId && { classId }),
      ...(sectionId && { sectionId }),
      ...(search && {
        OR: [
          { fullName: { contains: search, mode: "insensitive" as const } },
          {
            studentIdNumber: { contains: search, mode: "insensitive" as const },
          },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      prisma.student.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: { class: true, section: true },
      }),
      prisma.student.count({ where }),
    ]);

    return NextResponse.json({
      data: data.map(omitPasswordHash),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("GET /api/admin/students:", error);
    return NextResponse.json(
      { error: "Failed to fetch students" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const body = await request.json();
    const {
      fullName,
      classId,
      sectionId,
      guardianPhoneNumber,
      admissionYear,
      fatherName,
      motherName,
      dateOfBirth,
      bloodGroup,
      gender,
      phone,
      address,
      classRoll,
    } = body as {
      fullName: string;
      classId: string;
      sectionId: string;
      guardianPhoneNumber: string;
      admissionYear: number;
      fatherName?: string;
      motherName?: string;
      dateOfBirth?: string;
      bloodGroup?: string;
      gender?: string;
      phone?: string;
      address?: string;
      classRoll?: number;
    };

    if (
      !fullName ||
      !classId ||
      !sectionId ||
      !guardianPhoneNumber ||
      !admissionYear
    ) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 },
      );
    }

    const [school, currentStudentCount, validSection, currentYear] =
      await Promise.all([
        prisma.school.findUnique({
          where: { id: schoolId },
          select: { maxStudents: true },
        }),
        prisma.student.count({ where: { schoolId, deletedAt: null } }),
        prisma.section.findFirst({
          where: { id: sectionId, classId, schoolId, deletedAt: null },
          select: { id: true },
        }),
        prisma.studyYear.findFirst({ where: { schoolId, isCurrent: true } }),
      ]);

    if (!school) {
      return NextResponse.json({ error: "School not found" }, { status: 404 });
    }
    const quota = checkTenantQuota(currentStudentCount, school.maxStudents, 1);
    if (!quota.ok) {
      return NextResponse.json({ error: quota.reason }, { status: 403 });
    }
    if (!validSection) {
      return NextResponse.json(
        { error: "Invalid class or section for this school" },
        { status: 400 },
      );
    }

    const yearPrefix = `STU-${admissionYear}`;
    let created = null;
    let initialPassword = "";

    for (let attempt = 0; attempt < 5; attempt++) {
      const lastStudent = await prisma.student.findFirst({
        where: { schoolId, studentIdNumber: { startsWith: yearPrefix } },
        orderBy: { studentIdNumber: "desc" },
        select: { studentIdNumber: true },
      });

      let sequence = 1;
      if (lastStudent) {
        const lastSeq = parseInt(
          lastStudent.studentIdNumber.split("-").pop() ?? "0",
          10,
        );
        sequence = lastSeq + 1 + attempt;
      } else {
        sequence = 1 + attempt;
      }

      const studentIdNumber = `${yearPrefix}-${String(sequence).padStart(4, "0")}`;
      initialPassword = studentIdNumber;
      const passwordHash = await hash(initialPassword, 12);

      try {
        created = await prisma.student.create({
          data: {
            schoolId,
            fullName,
            classId,
            sectionId,
            guardianPhoneNumber,
            admissionYear,
            studentIdNumber,
            passwordHash,
            fatherName: fatherName || null,
            motherName: motherName || null,
            dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
            bloodGroup: bloodGroup || null,
            gender: gender || null,
            phone: phone || null,
            address: address || null,
            classRoll: classRoll ?? null,
            yearId: currentYear?.id ?? null,
          },
          include: { class: true, section: true, studyYear: true },
        });
        break;
      } catch (err: unknown) {
        const isUniqueViolation =
          typeof err === "object" &&
          err !== null &&
          "code" in err &&
          (err as { code?: string }).code === "P2002";
        if (!isUniqueViolation || attempt === 4) {
          throw err;
        }
      }
    }

    if (!created) {
      throw new Error("Could not generate unique student ID");
    }

    return NextResponse.json(
      { ...omitPasswordHash(created), initialPassword },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/admin/students:", error);
    return NextResponse.json(
      { error: "Failed to enroll student" },
      { status: 500 },
    );
  }
}

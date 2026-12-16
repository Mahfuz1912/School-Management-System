import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireActiveStudentSession } from "@/lib/tenant";

const updateProfileSchema = z.object({
  phone: z.string().trim().max(30).optional().nullable(),
  address: z.string().trim().max(250).optional().nullable(),
});

export async function GET() {
  const auth = await requireActiveStudentSession(await getSession());
  if (!auth.ok) return auth.response;

  try {
    const student = await prisma.student.findFirst({
      where: { id: auth.session.userId, schoolId: auth.schoolId, deletedAt: null },
      include: { class: true, section: true },
    });

    if (!student) {
      return NextResponse.json(
        { error: "Student not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      fullName: student.fullName,
      studentIdNumber: student.studentIdNumber,
      className: student.class.name,
      sectionName: student.section.name,
      admissionYear: student.admissionYear,
      guardianPhoneNumber: student.guardianPhoneNumber,
      fatherName: student.fatherName,
      motherName: student.motherName,
      dateOfBirth: student.dateOfBirth,
      bloodGroup: student.bloodGroup,
      gender: student.gender,
      phone: student.phone,
      address: student.address,
      photoUrl: student.photoUrl,
      createdAt: student.createdAt,
    });
  } catch (error) {
    console.error("GET /api/student/me:", error);
    return NextResponse.json(
      { error: "Failed to fetch student profile" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request) {
  const auth = await requireActiveStudentSession(await getSession());
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const existing = await prisma.student.findFirst({
      where: { id: auth.session.userId, schoolId: auth.schoolId, deletedAt: null },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const data: { phone?: string | null; address?: string | null } = {};
    if (parsed.data.phone !== undefined) {
      data.phone = parsed.data.phone ? parsed.data.phone : null;
    }
    if (parsed.data.address !== undefined) {
      data.address = parsed.data.address ? parsed.data.address : null;
    }

    const updated = await prisma.student.update({
      where: { id: existing.id },
      data,
      select: { phone: true, address: true },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/student/me:", error);
    return NextResponse.json(
      { error: "Failed to update student profile" },
      { status: 500 },
    );
  }
}

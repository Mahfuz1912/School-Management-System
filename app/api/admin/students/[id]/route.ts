import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { omitPasswordHash } from "@/lib/utils";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const student = await prisma.student.findFirst({
      where: { id, schoolId: session.schoolId, deletedAt: null },
      include: { class: true, section: true },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    return NextResponse.json(omitPasswordHash(student));
  } catch (error) {
    console.error("GET /api/admin/students/[id]:", error);
    return NextResponse.json(
      { error: "Failed to fetch student" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const { id } = await params;
    const existing = await prisma.student.findFirst({
      where: { id, schoolId, deletedAt: null },
      select: { id: true, classId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const body = await request.json();
    const {
      fullName,
      classId,
      sectionId,
      guardianPhoneNumber,
      fatherName,
      motherName,
      dateOfBirth,
      bloodGroup,
      gender,
      phone,
      address,
      classRoll,
    } = body as {
      fullName?: string;
      classId?: string;
      sectionId?: string;
      guardianPhoneNumber?: string;
      fatherName?: string;
      motherName?: string;
      dateOfBirth?: string;
      bloodGroup?: string;
      gender?: string;
      phone?: string;
      address?: string;
      classRoll?: number;
    };

    if (classId || sectionId) {
      const targetClassId = classId ?? existing.classId;
      if (sectionId) {
        const sec = await prisma.section.findFirst({
          where: { id: sectionId, classId: targetClassId, schoolId, deletedAt: null },
          select: { id: true },
        });
        if (!sec) {
          return NextResponse.json(
            { error: "Invalid class or section for this school" },
            { status: 400 },
          );
        }
      } else if (classId) {
        const cls = await prisma.class.findFirst({
          where: { id: classId, schoolId, deletedAt: null },
          select: { id: true },
        });
        if (!cls) {
          return NextResponse.json(
            { error: "Invalid class for this school" },
            { status: 400 },
          );
        }
      }
    }

    const data: Record<string, unknown> = {};
    if (fullName !== undefined) data.fullName = fullName;
    if (classId !== undefined) data.classId = classId;
    if (sectionId !== undefined) data.sectionId = sectionId;
    if (guardianPhoneNumber !== undefined)
      data.guardianPhoneNumber = guardianPhoneNumber;
    if (fatherName !== undefined) data.fatherName = fatherName || null;
    if (motherName !== undefined) data.motherName = motherName || null;
    if (dateOfBirth !== undefined)
      data.dateOfBirth = dateOfBirth ? new Date(dateOfBirth) : null;
    if (bloodGroup !== undefined) data.bloodGroup = bloodGroup || null;
    if (gender !== undefined) data.gender = gender || null;
    if (phone !== undefined) data.phone = phone || null;
    if (address !== undefined) data.address = address || null;
    if (classRoll !== undefined) data.classRoll = classRoll ?? null;

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 },
      );
    }

    const updated = await prisma.student.update({
      where: { id },
      data,
      include: { class: true, section: true },
    });

    return NextResponse.json(omitPasswordHash(updated));
  } catch (error) {
    console.error("PATCH /api/admin/students/[id]:", error);
    return NextResponse.json(
      { error: "Failed to update student" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const result = await prisma.student.updateMany({
      where: { id, schoolId: session.schoolId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/students/[id]:", error);
    return NextResponse.json(
      { error: "Failed to delete student" },
      { status: 500 },
    );
  }
}

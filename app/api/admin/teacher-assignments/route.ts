import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId") ?? undefined;
    const sectionId = searchParams.get("sectionId") ?? undefined;
    const search = searchParams.get("search") ?? undefined;

    const where = {
      schoolId,
      ...(classId && { classId }),
      ...(sectionId && { sectionId }),
      ...(search && {
        subject: {
          name: { contains: search, mode: "insensitive" as const },
        },
      }),
    };

    const data = await prisma.teacherSubjectClass.findMany({
      where,
      orderBy: [{ classId: "asc" }, { subjectId: "asc" }],
      include: {
        teacher: { select: { id: true, fullName: true, googleEmail: true } },
        subject: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(data);
  } catch (error) {
    console.error("GET /api/admin/teacher-assignments:", error);
    return NextResponse.json(
      { error: "Failed to fetch assignments" },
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
    const { teacherId, subjectId, classId, sectionId } = body as {
      teacherId: string;
      subjectId: string;
      classId: string;
      sectionId: string;
    };

    if (!teacherId || !subjectId || !classId || !sectionId) {
      return NextResponse.json(
        { error: "Teacher, subject, class, and section are required" },
        { status: 400 },
      );
    }

    const [teacher, subject, section] = await Promise.all([
      prisma.user.findFirst({
        where: { id: teacherId, schoolId, deletedAt: null },
        select: { id: true },
      }),
      prisma.subject.findFirst({
        where: { id: subjectId, classId, schoolId },
        select: { id: true },
      }),
      prisma.section.findFirst({
        where: { id: sectionId, classId, schoolId, deletedAt: null },
        select: { id: true },
      }),
    ]);

    if (!teacher || !subject || !section) {
      return NextResponse.json(
        { error: "Teacher, subject, class, or section does not belong to this school" },
        { status: 400 },
      );
    }

    const existing = await prisma.teacherSubjectClass.findUnique({
      where: {
        teacherId_subjectId_classId_sectionId: {
          teacherId,
          subjectId,
          classId,
          sectionId,
        },
      },
    });
    if (existing) {
      return NextResponse.json(
        { error: "This assignment already exists" },
        { status: 409 },
      );
    }

    const created = await prisma.teacherSubjectClass.create({
      data: { schoolId, teacherId, subjectId, classId, sectionId },
      include: {
        teacher: { select: { id: true, fullName: true, googleEmail: true } },
        subject: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/teacher-assignments:", error);
    return NextResponse.json(
      { error: "Failed to create assignment" },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const body = await request.json();
    const { id, teacherId } = body as { id: string; teacherId: string };

    if (!id || !teacherId) {
      return NextResponse.json(
        { error: "ID and teacher are required" },
        { status: 400 },
      );
    }

    const [existing, teacher] = await Promise.all([
      prisma.teacherSubjectClass.findFirst({ where: { id, schoolId } }),
      prisma.user.findFirst({
        where: { id: teacherId, schoolId, deletedAt: null },
        select: { id: true },
      }),
    ]);

    if (!existing) {
      return NextResponse.json(
        { error: "Assignment not found" },
        { status: 404 },
      );
    }
    if (!teacher) {
      return NextResponse.json({ error: "Teacher not found" }, { status: 404 });
    }

    const duplicate = await prisma.teacherSubjectClass.findUnique({
      where: {
        teacherId_subjectId_classId_sectionId: {
          teacherId,
          subjectId: existing.subjectId,
          classId: existing.classId,
          sectionId: existing.sectionId,
        },
      },
    });
    if (duplicate && duplicate.id !== id) {
      return NextResponse.json(
        { error: "This assignment already exists" },
        { status: 409 },
      );
    }

    const updated = await prisma.teacherSubjectClass.update({
      where: { id },
      data: { teacherId },
      include: {
        teacher: { select: { id: true, fullName: true, googleEmail: true } },
        subject: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/admin/teacher-assignments:", error);
    return NextResponse.json(
      { error: "Failed to update assignment" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id } = body as { id: string };

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    const result = await prisma.teacherSubjectClass.deleteMany({
      where: { id, schoolId: session.schoolId },
    });
    if (result.count === 0) {
      return NextResponse.json(
        { error: "Assignment not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/teacher-assignments:", error);
    return NextResponse.json(
      { error: "Failed to delete assignment" },
      { status: 500 },
    );
  }
}

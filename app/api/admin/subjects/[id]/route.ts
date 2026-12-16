import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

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
    const subject = await prisma.subject.findFirst({
      where: { id, schoolId: session.schoolId },
      include: { class: { select: { id: true, name: true } } },
    });

    if (!subject) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    return NextResponse.json(subject);
  } catch (error) {
    console.error("GET /api/admin/subjects/[id]:", error);
    return NextResponse.json(
      { error: "Failed to fetch subject" },
      { status: 500 },
    );
  }
}

export async function PUT(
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
    const body = await request.json();
    const { name } = body as { name: string };

    if (!name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const subject = await prisma.subject.findFirst({
      where: { id, schoolId },
    });
    if (!subject) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    const duplicate = await prisma.subject.findFirst({
      where: {
        schoolId,
        name: name.trim(),
        classId: subject.classId,
        id: { not: id },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "A subject with this name already exists in this class" },
        { status: 409 },
      );
    }

    const updated = await prisma.subject.update({
      where: { id },
      data: { name: name.trim() },
      include: { class: { select: { id: true, name: true } } },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/admin/subjects/[id]:", error);
    return NextResponse.json(
      { error: "Failed to update subject" },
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
    const subject = await prisma.subject.findFirst({
      where: { id, schoolId: session.schoolId },
      include: {
        _count: {
          select: {
            examMarks: true,
            classRoutines: true,
            teacherAssignments: true,
          },
        },
      },
    });
    if (!subject) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }
    if (
      subject._count.examMarks > 0 ||
      subject._count.classRoutines > 0 ||
      subject._count.teacherAssignments > 0
    ) {
      return NextResponse.json(
        {
          error:
            "Cannot delete subject that has exam marks, routine periods, or teacher assignments",
        },
        { status: 400 },
      );
    }

    await prisma.subject.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/subjects/[id]:", error);
    return NextResponse.json(
      { error: "Failed to delete subject" },
      { status: 500 },
    );
  }
}

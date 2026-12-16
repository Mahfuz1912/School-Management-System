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

    const where = {
      schoolId,
      ...(classId && { classId }),
    };

    const exams = await prisma.exam.findMany({
      where,
      include: {
        class: { select: { id: true, name: true } },
        examType: { select: { id: true, name: true } },
        _count: { select: { examMarks: true } },
      },
      orderBy: { date: "desc" },
    });

    return NextResponse.json(exams);
  } catch (error) {
    console.error("GET /api/admin/exams:", error);
    return NextResponse.json(
      { error: "Failed to fetch exams" },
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
    const { name, date, classId, examTypeId, isPublished } = body as {
      name: string;
      date: string;
      classId: string;
      examTypeId: string;
      isPublished?: boolean;
    };

    if (!name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (!date) {
      return NextResponse.json({ error: "Date is required" }, { status: 400 });
    }
    if (!classId) {
      return NextResponse.json({ error: "Class is required" }, { status: 400 });
    }

    const cls = await prisma.class.findFirst({
      where: { id: classId, schoolId, deletedAt: null },
      select: { id: true },
    });
    if (!cls) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    if (examTypeId) {
      const et = await prisma.examType.findFirst({
        where: { id: examTypeId, schoolId },
        select: { id: true },
      });
      if (!et) {
        return NextResponse.json(
          { error: "Exam type not found" },
          { status: 404 },
        );
      }
    }

    const created = await prisma.exam.create({
      data: {
        schoolId,
        name: name.trim(),
        date: new Date(date),
        classId,
        examTypeId: examTypeId || null,
        isPublished: isPublished ?? true,
      },
      include: {
        class: { select: { id: true, name: true } },
        examType: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/exams:", error);
    return NextResponse.json(
      { error: "Failed to create exam" },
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
    const { id, name, date, classId, examTypeId, isPublished } = body as {
      id: string;
      name?: string;
      date?: string;
      classId?: string;
      examTypeId?: string | null;
      isPublished?: boolean;
    };

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    const existing = await prisma.exam.findFirst({
      where: { id, schoolId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }

    if (classId) {
      const cls = await prisma.class.findFirst({
        where: { id: classId, schoolId, deletedAt: null },
        select: { id: true },
      });
      if (!cls) {
        return NextResponse.json({ error: "Class not found" }, { status: 404 });
      }
    }

    const updated = await prisma.exam.update({
      where: { id },
      data: {
        name: name?.trim() ?? undefined,
        date: date ? new Date(date) : undefined,
        classId: classId || undefined,
        examTypeId: examTypeId !== undefined ? examTypeId || null : undefined,
        isPublished: isPublished !== undefined ? isPublished : undefined,
      },
      include: {
        class: { select: { id: true, name: true } },
        examType: { select: { id: true, name: true } },
        _count: { select: { examMarks: true } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/admin/exams:", error);
    return NextResponse.json(
      { error: "Failed to update exam" },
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

    const existing = await prisma.exam.findFirst({
      where: { id, schoolId: session.schoolId },
      include: { _count: { select: { examMarks: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }

    if (existing._count.examMarks > 0) {
      return NextResponse.json(
        { error: "Cannot delete exam with existing marks. Remove marks first." },
        { status: 400 },
      );
    }

    await prisma.exam.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/exams:", error);
    return NextResponse.json(
      { error: "Failed to delete exam" },
      { status: 500 },
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId") ?? undefined;

    const where = {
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
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { name, date, classId, examTypeId } = body as {
      name: string;
      date: string;
      classId: string;
      examTypeId: string;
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

    const created = await prisma.exam.create({
      data: {
        name: name.trim(),
        date: new Date(date),
        classId,
        examTypeId: examTypeId || null,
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
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id, name, date, classId, examTypeId } = body as {
      id: string;
      name: string;
      date: string;
      classId: string;
      examTypeId: string;
    };

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    const existing = await prisma.exam.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }

    const updated = await prisma.exam.update({
      where: { id },
      data: {
        name: name?.trim(),
        date: date ? new Date(date) : undefined,
        classId: classId || undefined,
        examTypeId: examTypeId || null,
      },
      include: {
        class: { select: { id: true, name: true } },
        examType: { select: { id: true, name: true } },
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
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id } = body as { id: string };

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    const existing = await prisma.exam.findUnique({
      where: { id },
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

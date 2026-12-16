import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const types = await prisma.examType.findMany({
      where: { schoolId: session.schoolId },
      orderBy: { name: "asc" },
      include: { _count: { select: { exams: true } } },
    });
    return NextResponse.json(types);
  } catch (error) {
    console.error("GET /api/admin/exam-types:", error);
    return NextResponse.json(
      { error: "Failed to fetch exam types" },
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
    const { name } = body as { name: string };

    if (!name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const existing = await prisma.examType.findFirst({
      where: { schoolId, name: name.trim() },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An exam type with this name already exists" },
        { status: 409 },
      );
    }

    const created = await prisma.examType.create({
      data: { schoolId, name: name.trim() },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/exam-types:", error);
    return NextResponse.json(
      { error: "Failed to create exam type" },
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
    const { id, name } = body as { id: string; name: string };

    if (!id || !name?.trim()) {
      return NextResponse.json(
        { error: "ID and name are required" },
        { status: 400 },
      );
    }

    const existing = await prisma.examType.findFirst({
      where: { id, schoolId },
      include: { _count: { select: { exams: true } } },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Exam type not found" },
        { status: 404 },
      );
    }
    if (existing._count.exams > 0) {
      return NextResponse.json(
        { error: "Cannot edit exam type used by existing exams" },
        { status: 400 },
      );
    }

    const duplicate = await prisma.examType.findFirst({
      where: { schoolId, name: name.trim(), id: { not: id } },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "An exam type with this name already exists" },
        { status: 409 },
      );
    }

    const updated = await prisma.examType.update({
      where: { id },
      data: { name: name.trim() },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/admin/exam-types:", error);
    return NextResponse.json(
      { error: "Failed to update exam type" },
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

    const existing = await prisma.examType.findFirst({
      where: { id, schoolId: session.schoolId },
      include: { _count: { select: { exams: true } } },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Exam type not found" },
        { status: 404 },
      );
    }
    if (existing._count.exams > 0) {
      return NextResponse.json(
        { error: "Cannot delete exam type used by existing exams" },
        { status: 400 },
      );
    }

    await prisma.examType.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/exam-types:", error);
    return NextResponse.json(
      { error: "Failed to delete exam type" },
      { status: 500 },
    );
  }
}

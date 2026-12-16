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
    const cls = await prisma.class.findFirst({
      where: { id, schoolId: session.schoolId, deletedAt: null },
    });

    if (!cls) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    return NextResponse.json(cls);
  } catch (error) {
    console.error("GET /api/admin/classes/[id]:", error);
    return NextResponse.json(
      { error: "Failed to fetch class" },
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
    const trimmedName = name?.trim();

    if (!trimmedName) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const existing = await prisma.class.findFirst({
      where: { id, schoolId, deletedAt: null },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    const duplicate = await prisma.class.findFirst({
      where: {
        schoolId,
        name: { equals: trimmedName, mode: "insensitive" },
        id: { not: id },
        deletedAt: null,
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "A class with this name already exists" },
        { status: 409 },
      );
    }

    const updated = await prisma.class.update({
      where: { id },
      data: { name: trimmedName },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/admin/classes/[id]:", error);
    return NextResponse.json(
      { error: "Failed to update class" },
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
  const schoolId = session.schoolId;

  try {
    const { id } = await params;
    const existing = await prisma.class.findFirst({
      where: { id, schoolId, deletedAt: null },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    const activeStudents = await prisma.student.count({
      where: { schoolId, classId: id, deletedAt: null },
    });
    if (activeStudents > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete class with ${activeStudents} enrolled student(s)`,
        },
        { status: 400 },
      );
    }

    await prisma.$transaction([
      prisma.section.updateMany({
        where: { schoolId, classId: id, deletedAt: null },
        data: { deletedAt: new Date() },
      }),
      prisma.class.update({
        where: { id },
        data: { deletedAt: new Date() },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/classes/[id]:", error);
    return NextResponse.json(
      { error: "Failed to delete class" },
      { status: 500 },
    );
  }
}

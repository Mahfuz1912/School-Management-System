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
    const section = await prisma.section.findFirst({
      where: { id, schoolId: session.schoolId, deletedAt: null },
      include: { class: true },
    });

    if (!section) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    return NextResponse.json(section);
  } catch (error) {
    console.error("GET /api/admin/sections/[id]:", error);
    return NextResponse.json(
      { error: "Failed to fetch section" },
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
    const { name, classId } = body as { name?: string; classId?: string };

    const existing = await prisma.section.findFirst({
      where: { id, schoolId, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    const nextName = name !== undefined ? name.trim() : existing.name;
    const nextClassId = classId ?? existing.classId;
    if (!nextName) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    if (classId) {
      const targetClass = await prisma.class.findFirst({
        where: { id: classId, schoolId, deletedAt: null },
        select: { id: true },
      });
      if (!targetClass) {
        return NextResponse.json({ error: "Class not found" }, { status: 404 });
      }
    }

    const duplicate = await prisma.section.findFirst({
      where: {
        schoolId,
        classId: nextClassId,
        name: { equals: nextName, mode: "insensitive" },
        id: { not: id },
        deletedAt: null,
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "A section with this name already exists in this class" },
        { status: 409 },
      );
    }

    const updated = await prisma.section.update({
      where: { id },
      data: {
        name: nextName,
        classId: nextClassId,
      },
      include: { class: true },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/admin/sections/[id]:", error);
    return NextResponse.json(
      { error: "Failed to update section" },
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
    const existing = await prisma.section.findFirst({
      where: { id, schoolId, deletedAt: null },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    const activeStudents = await prisma.student.count({
      where: { schoolId, sectionId: id, deletedAt: null },
    });
    if (activeStudents > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete section with ${activeStudents} enrolled student(s)`,
        },
        { status: 400 },
      );
    }

    await prisma.section.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/sections/[id]:", error);
    return NextResponse.json(
      { error: "Failed to delete section" },
      { status: 500 },
    );
  }
}

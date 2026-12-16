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
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)),
    );
    const classId = searchParams.get("classId") ?? undefined;

    const where = {
      schoolId,
      deletedAt: null,
      ...(classId && { classId }),
    };

    const [data, total] = await Promise.all([
      prisma.section.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { name: "asc" },
        include: { class: true },
      }),
      prisma.section.count({ where }),
    ]);

    return NextResponse.json({
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("GET /api/admin/sections:", error);
    return NextResponse.json(
      { error: "Failed to fetch sections" },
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
    const { name, classId } = body as { name: string; classId: string };

    const trimmedName = name?.trim();
    if (!trimmedName || !classId) {
      return NextResponse.json(
        { error: "Name and classId are required" },
        { status: 400 },
      );
    }

    const cls = await prisma.class.findFirst({
      where: { id: classId, schoolId, deletedAt: null },
      select: { id: true },
    });
    if (!cls) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    const existing = await prisma.section.findFirst({
      where: {
        schoolId,
        classId,
        name: { equals: trimmedName, mode: "insensitive" },
      },
    });
    if (existing && !existing.deletedAt) {
      return NextResponse.json(
        { error: "A section with this name already exists in this class" },
        { status: 409 },
      );
    }

    if (existing && existing.deletedAt) {
      const reactivated = await prisma.section.update({
        where: { id: existing.id },
        data: { deletedAt: null, name: trimmedName },
        include: { class: true },
      });
      return NextResponse.json(reactivated, { status: 201 });
    }

    const created = await prisma.section.create({
      data: { schoolId, name: trimmedName, classId },
      include: { class: true },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/sections:", error);
    return NextResponse.json(
      { error: "Failed to create section" },
      { status: 500 },
    );
  }
}

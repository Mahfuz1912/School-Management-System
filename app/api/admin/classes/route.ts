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
    const search = searchParams.get("search") ?? undefined;

    const where = {
      schoolId,
      deletedAt: null,
      ...(search && {
        name: { contains: search, mode: "insensitive" as const },
      }),
    };

    const [data, total] = await Promise.all([
      prisma.class.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { name: "asc" },
      }),
      prisma.class.count({ where }),
    ]);

    return NextResponse.json({
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("GET /api/admin/classes:", error);
    return NextResponse.json(
      { error: "Failed to fetch classes" },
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

    const trimmedName = name?.trim();
    if (!trimmedName) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const existing = await prisma.class.findFirst({
      where: {
        schoolId,
        name: { equals: trimmedName, mode: "insensitive" },
      },
      include: { sections: { where: { deletedAt: null } } },
    });
    if (existing && !existing.deletedAt) {
      return NextResponse.json(
        { error: "A class with this name already exists" },
        { status: 409 },
      );
    }

    if (existing && existing.deletedAt) {
      const reactivated = await prisma.class.update({
        where: { id: existing.id },
        data: {
          deletedAt: null,
          name: trimmedName,
          ...(existing.sections.length === 0 && {
            sections: { create: { name: "Section A", schoolId } },
          }),
        },
        include: { sections: { where: { deletedAt: null } } },
      });
      return NextResponse.json(reactivated, { status: 201 });
    }

    const created = await prisma.class.create({
      data: {
        schoolId,
        name: trimmedName,
        sections: { create: { name: "Section A", schoolId } },
      },
      include: { sections: true },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/classes:", error);
    return NextResponse.json(
      { error: "Failed to create class" },
      { status: 500 },
    );
  }
}

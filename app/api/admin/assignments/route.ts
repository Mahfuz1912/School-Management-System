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
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)),
    );
    const teacherId = searchParams.get("teacherId") ?? undefined;
    const classId = searchParams.get("classId") ?? undefined;

    const where = {
      ...(teacherId && { teacherId }),
      ...(classId && { classId }),
    };

    const [data, total] = await Promise.all([
      prisma.teacherSubjectClass.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          teacher: true,
          subject: true,
          class: true,
          section: true,
        },
      }),
      prisma.teacherSubjectClass.count({ where }),
    ]);

    return NextResponse.json({
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("GET /api/admin/assignments:", error);
    return NextResponse.json(
      { error: "Failed to fetch assignments" },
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
    const { teacherId, subjectId, classId, sectionId } = body as {
      teacherId: string;
      subjectId: string;
      classId: string;
      sectionId: string;
    };

    if (!teacherId || !subjectId || !classId || !sectionId) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 },
      );
    }

    const created = await prisma.teacherSubjectClass.create({
      data: { teacherId, subjectId, classId, sectionId },
      include: {
        teacher: true,
        subject: true,
        class: true,
        section: true,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/assignments:", error);
    return NextResponse.json(
      { error: "Failed to create assignment" },
      { status: 500 },
    );
  }
}

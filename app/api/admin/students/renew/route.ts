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
    const search = searchParams.get("search") ?? undefined;
    const classId = searchParams.get("classId") ?? undefined;

    const where: Record<string, unknown> = {
      deletedAt: null,
      renewed: true,
      ...(classId && { classId }),
      ...(search && {
        OR: [
          { fullName: { contains: search, mode: "insensitive" as const } },
          {
            studentIdNumber: {
              contains: search,
              mode: "insensitive" as const,
            },
          },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      prisma.student.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: { class: true, section: true, studyYear: true },
      }),
      prisma.student.count({ where }),
    ]);

    return NextResponse.json({
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("GET /api/admin/students/renew:", error);
    return NextResponse.json(
      { error: "Failed to fetch students" },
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
    const { studentId, newClassId, newSectionId } = body as {
      studentId: string;
      newClassId: string;
      newSectionId: string;
    };

    if (!studentId || !newClassId || !newSectionId) {
      return NextResponse.json(
        { error: "Student ID, new class, and new section are required" },
        { status: 400 },
      );
    }

    const student = await prisma.student.findFirst({
      where: { id: studentId, deletedAt: null },
    });
    if (!student) {
      return NextResponse.json(
        { error: "Student not found" },
        { status: 404 },
      );
    }

    const newClass = await prisma.class.findFirst({
      where: { id: newClassId, deletedAt: null },
    });
    if (!newClass) {
      return NextResponse.json(
        { error: "New class not found" },
        { status: 404 },
      );
    }

    const newSection = await prisma.section.findFirst({
      where: { id: newSectionId, classId: newClassId, deletedAt: null },
    });
    if (!newSection) {
      return NextResponse.json(
        { error: "Section not found in the selected class" },
        { status: 404 },
      );
    }

    const currentYear = await prisma.studyYear.findFirst({
      where: { isCurrent: true },
    });

    const updated = await prisma.student.update({
      where: { id: studentId },
      data: {
        classId: newClassId,
        sectionId: newSectionId,
        renewed: true,
        yearId: currentYear?.id ?? null,
      },
      include: { class: true, section: true, studyYear: true },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("POST /api/admin/students/renew:", error);
    return NextResponse.json(
      { error: "Failed to renew student" },
      { status: 500 },
    );
  }
}

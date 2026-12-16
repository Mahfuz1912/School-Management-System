import { NextRequest, NextResponse } from "next/server";
import { hardDeleteStudentsByIds, prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { omitPasswordHash } from "@/lib/utils";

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
    const classId = searchParams.get("classId") ?? undefined;

    const where = {
      schoolId,
      deletedAt: null,
      renewed: false,
      ...(classId && { classId }),
      ...(search && {
        OR: [
          { fullName: { contains: search, mode: "insensitive" as const } },
          {
            studentIdNumber: { contains: search, mode: "insensitive" as const },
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
      data: data.map(omitPasswordHash),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("GET /api/admin/students/old:", error);
    return NextResponse.json(
      { error: "Failed to fetch old students" },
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
    const { ids } = body as { ids?: string[] };

    if (ids && ids.length > 0) {
      const targets = await prisma.student.findMany({
        where: { schoolId, id: { in: ids }, renewed: false },
        select: { id: true },
      });
      const deletedCount = await hardDeleteStudentsByIds(
        targets.map((t) => t.id),
      );
      return NextResponse.json({ deleted: deletedCount });
    }

    const targets = await prisma.student.findMany({
      where: { schoolId, renewed: false, deletedAt: null },
      select: { id: true },
    });
    const deletedCount = await hardDeleteStudentsByIds(
      targets.map((t) => t.id),
    );
    return NextResponse.json({ deleted: deletedCount });
  } catch (error) {
    console.error("POST /api/admin/students/old:", error);
    return NextResponse.json(
      { error: "Failed to delete old students" },
      { status: 500 },
    );
  }
}

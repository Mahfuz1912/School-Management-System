import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getTodayUtcDate } from "@/lib/utils";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const teacher = await prisma.user.findFirst({
      where: { id: session.userId, deletedAt: null },
      select: { id: true },
    });
    if (!teacher) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const today = getTodayUtcDate();

    const [record, history] = await Promise.all([
      prisma.teacherAttendance.findUnique({
        where: { teacherId_date: { teacherId: session.userId, date: today } },
      }),
      prisma.teacherAttendance.findMany({
        where: { teacherId: session.userId },
        orderBy: { date: "desc" },
        take: 14,
      }),
    ]);

    return NextResponse.json({
      date: today.toISOString(),
      status: record?.status ?? null,
      history: history.map((h) => ({
        id: h.id,
        date: h.date,
        status: h.status,
      })),
    });
  } catch (error) {
    console.error("GET /api/teacher/attendance/self:", error);
    return NextResponse.json(
      { error: "Failed to fetch check-in status" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "TEACHER" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const teacher = await prisma.user.findFirst({
      where: { id: session.userId, deletedAt: null },
      select: { id: true },
    });
    if (!teacher) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { status } = body as { status: "PRESENT" | "ABSENT" | "LATE" };

    if (!["PRESENT", "ABSENT", "LATE"].includes(status)) {
      return NextResponse.json(
        { error: "status must be PRESENT, ABSENT, or LATE" },
        { status: 400 },
      );
    }

    const today = getTodayUtcDate();

    const existing = await prisma.teacherAttendance.findUnique({
      where: { teacherId_date: { teacherId: session.userId, date: today } },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Already checked in today" },
        { status: 409 },
      );
    }

    const record = await prisma.teacherAttendance.create({
      data: { schoolId, teacherId: session.userId, date: today, status },
    });

    return NextResponse.json(record);
  } catch (error) {
    console.error("POST /api/teacher/attendance/self:", error);
    return NextResponse.json({ error: "Failed to check in" }, { status: 500 });
  }
}

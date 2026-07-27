import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const record = await prisma.teacherAttendance.findUnique({
      where: { teacherId_date: { teacherId: session.userId, date: today } },
    });

    return NextResponse.json({
      date: today.toISOString(),
      status: record?.status ?? null,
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
  if (session?.role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { status } = body as { status: "PRESENT" | "ABSENT" | "LATE" };

    if (!status) {
      return NextResponse.json(
        { error: "status is required" },
        { status: 400 },
      );
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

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
      data: { teacherId: session.userId, date: today, status },
    });

    return NextResponse.json(record);
  } catch (error) {
    console.error("POST /api/teacher/attendance/self:", error);
    return NextResponse.json({ error: "Failed to check in" }, { status: 500 });
  }
}

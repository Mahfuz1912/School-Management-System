import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const dateStr = searchParams.get("date");
    const classId = searchParams.get("classId");
    const sectionId = searchParams.get("sectionId");

    if (!dateStr || !classId || !sectionId) {
      return NextResponse.json(
        { error: "date, classId, and sectionId are required" },
        { status: 400 },
      );
    }

    const date = new Date(dateStr);

    const students = await prisma.student.findMany({
      where: { classId, sectionId, deletedAt: null },
      orderBy: { classRoll: "asc" },
    });

    const existingAttendance = await prisma.attendance.findMany({
      where: {
        studentId: { in: students.map((s) => s.id) },
        date,
      },
    });

    const attendanceMap = new Map(
      existingAttendance.map((a) => [a.studentId, a]),
    );

    const result = students.map((s) => ({
      studentId: s.id,
      fullName: s.fullName,
      studentIdNumber: s.studentIdNumber,
      classRoll: s.classRoll,
      status: attendanceMap.get(s.id)?.status ?? null,
      attendanceId: attendanceMap.get(s.id)?.id ?? null,
    }));

    return NextResponse.json({ date: dateStr, students: result });
  } catch (error) {
    console.error("GET /api/teacher/attendance:", error);
    return NextResponse.json(
      { error: "Failed to fetch attendance" },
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
    const { date: dateStr, entries } = body as {
      date: string;
      entries: { studentId: string; status: "PRESENT" | "ABSENT" | "LATE" }[];
    };

    if (!dateStr || !entries?.length) {
      return NextResponse.json(
        { error: "date and entries are required" },
        { status: 400 },
      );
    }

    const date = new Date(dateStr);

    // Upsert: one record per student per day, with markedByTeacherId + createdAt audit trail
    const results = await Promise.all(
      entries.map(async (entry) => {
        const existing = await prisma.attendance.findUnique({
          where: { studentId_date: { studentId: entry.studentId, date } },
        });

        if (existing) {
          if (existing.status !== entry.status) {
            // Create an edit log instead of silently overwriting
            await prisma.attendanceLog.create({
              data: {
                attendanceId: existing.id,
                previousStatus: existing.status,
                newStatus: entry.status,
                changedByTeacherId: session.userId,
              },
            });
            return prisma.attendance.update({
              where: { id: existing.id },
              data: { status: entry.status, markedByTeacherId: session.userId },
            });
          }
          return existing;
        }

        return prisma.attendance.create({
          data: {
            studentId: entry.studentId,
            date,
            status: entry.status,
            markedByTeacherId: session.userId,
          },
        });
      }),
    );

    return NextResponse.json({ count: results.length });
  } catch (error) {
    console.error("POST /api/teacher/attendance:", error);
    return NextResponse.json(
      { error: "Failed to submit attendance" },
      { status: 500 },
    );
  }
}

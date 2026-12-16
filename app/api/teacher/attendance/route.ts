import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

const VALID_STATUSES = new Set(["PRESENT", "ABSENT", "LATE"]);

export async function GET(request: NextRequest) {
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

    const assignment = await prisma.teacherSubjectClass.findFirst({
      where: { teacherId: session.userId, classId, sectionId },
    });
    if (!assignment) {
      return NextResponse.json(
        { error: "You are not assigned to this class and section" },
        { status: 403 },
      );
    }

    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) {
      return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    }

    const students = await prisma.student.findMany({
      where: { schoolId, classId, sectionId, deletedAt: null },
      orderBy: { classRoll: "asc" },
    });

    const existingAttendance = await prisma.attendance.findMany({
      where: {
        schoolId,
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
    if (Number.isNaN(date.getTime())) {
      return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    }

    for (const entry of entries) {
      if (!entry.studentId || !VALID_STATUSES.has(entry.status)) {
        return NextResponse.json(
          { error: "Invalid attendance entry" },
          { status: 400 },
        );
      }
    }

    // Verify teacher is assigned to every student's class/section
    const [assignments, students] = await Promise.all([
      prisma.teacherSubjectClass.findMany({
        where: { teacherId: session.userId },
        select: { classId: true, sectionId: true },
      }),
      prisma.student.findMany({
        where: {
          id: { in: entries.map((e) => e.studentId) },
          deletedAt: null,
        },
        select: { id: true, classId: true, sectionId: true },
      }),
    ]);

    const allowedCombos = new Set(
      assignments.map((a) => `${a.classId}:${a.sectionId}`),
    );
    const studentMap = new Map(students.map((s) => [s.id, s]));

    for (const entry of entries) {
      const student = studentMap.get(entry.studentId);
      if (!student) {
        return NextResponse.json(
          { error: "One or more students not found" },
          { status: 404 },
        );
      }
      if (!allowedCombos.has(`${student.classId}:${student.sectionId}`)) {
        return NextResponse.json(
          { error: "You are not assigned to one or more selected students" },
          { status: 403 },
        );
      }
    }

    // Upsert: one record per student per day, with audit trail on changes
    const results = await Promise.all(
      entries.map(async (entry) => {
        const existing = await prisma.attendance.findUnique({
          where: { studentId_date: { studentId: entry.studentId, date } },
        });

        if (existing) {
          if (existing.status !== entry.status) {
            await prisma.attendanceLog.create({
              data: {
                schoolId,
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
            schoolId,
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

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireActiveStaffSession } from "@/lib/tenant";
import { getTodayUtcDate } from "@/lib/utils";

export async function GET() {
  const auth = await requireActiveStaffSession(await getSession(), ["TEACHER"]);
  if (!auth.ok) return auth.response;
  const session = auth.session;
  const schoolId = auth.schoolId;

  try {

    const today = getTodayUtcDate();
    const dayOfWeek = new Date().getDay();

    const [
      assignments,
      todayCheckIn,
      todayRoutine,
      pendingLeaves,
      recentNotices,
    ] = await Promise.all([
      prisma.teacherSubjectClass.findMany({
        where: { teacherId: session.userId },
        select: { classId: true, sectionId: true, subjectId: true },
      }),
      prisma.teacherAttendance.findUnique({
        where: { teacherId_date: { teacherId: session.userId, date: today } },
      }),
      prisma.classRoutine.findMany({
        where: { teacherId: session.userId, dayOfWeek },
        include: {
          subject: { select: { name: true } },
          class: { select: { name: true } },
          section: { select: { name: true } },
        },
        orderBy: { startTime: "asc" },
      }),
      prisma.leaveApplication.count({
        where: { teacherId: session.userId, status: "PENDING" },
      }),
      prisma.notice.findMany({
        where: { schoolId, targetRole: { in: ["ALL", "STAFF", "TEACHER"] } },
        take: 4,
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, createdAt: true },
      }),
    ]);

    const uniqueClasses = new Set(
      assignments.map((a) => `${a.classId}:${a.sectionId}`),
    ).size;

    return NextResponse.json({
      assignmentsCount: assignments.length,
      classesCount: uniqueClasses,
      checkInStatus: todayCheckIn?.status ?? null,
      pendingLeaves,
      todayClasses: todayRoutine.map((r) => ({
        id: r.id,
        subject: r.subject.name,
        className: r.class.name,
        sectionName: r.section.name,
        startTime: r.startTime,
        endTime: r.endTime,
      })),
      recentNotices,
    });
  } catch (error) {
    console.error("GET /api/teacher/dashboard:", error);
    return NextResponse.json(
      { error: "Failed to load teacher dashboard" },
      { status: 500 },
    );
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireActiveStaffSession } from "@/lib/tenant";
import { getTodayUtcDate } from "@/lib/utils";

export async function GET() {
  const auth = await requireActiveStaffSession(await getSession(), ["HEADTEACHER"]);
  if (!auth.ok) return auth.response;
  const schoolId = auth.schoolId;

  try {
    const today = getTodayUtcDate();

    const [
      totalStudents,
      totalTeachers,
      pendingLeaves,
      todayAttendance,
      teacherCheckIns,
      recentNotices,
    ] = await Promise.all([
      prisma.student.count({ where: { schoolId, deletedAt: null } }),
      prisma.user.count({
        where: { schoolId, deletedAt: null, role: "TEACHER" },
      }),
      prisma.leaveApplication.count({ where: { schoolId, status: "PENDING" } }),
      prisma.attendance.groupBy({
        by: ["status"],
        where: { schoolId, date: today },
        _count: { id: true },
      }),
      prisma.teacherAttendance.count({
        where: { schoolId, date: today, status: { in: ["PRESENT", "LATE"] } },
      }),
      prisma.notice.findMany({
        where: { schoolId },
        take: 4,
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, targetRole: true, createdAt: true },
      }),
    ]);

    const present =
      todayAttendance.find((s) => s.status === "PRESENT")?._count.id ?? 0;
    const absent =
      todayAttendance.find((s) => s.status === "ABSENT")?._count.id ?? 0;
    const late =
      todayAttendance.find((s) => s.status === "LATE")?._count.id ?? 0;
    const totalMarked = present + absent + late;

    return NextResponse.json({
      totalStudents,
      totalTeachers,
      pendingLeaves,
      teacherCheckIns,
      attendanceToday: {
        present,
        absent,
        late,
        totalMarked,
        percentage:
          totalMarked > 0
            ? Math.round(((present + late) / totalMarked) * 1000) / 10
            : 0,
      },
      recentNotices,
    });
  } catch (error) {
    console.error("GET /api/headteacher/dashboard:", error);
    return NextResponse.json(
      { error: "Failed to load dashboard summary" },
      { status: 500 },
    );
  }
}

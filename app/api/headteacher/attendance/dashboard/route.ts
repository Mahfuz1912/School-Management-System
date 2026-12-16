import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getTodayUtcDate } from "@/lib/utils";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "HEADTEACHER" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const { searchParams } = new URL(request.url);
    const daysParam = parseInt(searchParams.get("days") ?? "30", 10);
    const days = Math.min(365, Math.max(1, daysParam));

    const today = getTodayUtcDate();
    const startDate = new Date(today);
    startDate.setUTCDate(startDate.getUTCDate() - days + 1);

    // 1. Today's stats (from Attendance table)
    const todayStatsRaw = await prisma.attendance.groupBy({
      by: ["status"],
      where: { schoolId, date: today },
      _count: { id: true },
    });

    const todayPresent =
      todayStatsRaw.find((s) => s.status === "PRESENT")?._count.id ?? 0;
    const todayAbsent =
      todayStatsRaw.find((s) => s.status === "ABSENT")?._count.id ?? 0;
    const todayLate =
      todayStatsRaw.find((s) => s.status === "LATE")?._count.id ?? 0;
    const todayTotal = todayPresent + todayAbsent + todayLate;

    // 2. Total enrolled students (non-deleted)
    const totalStudents = await prisma.student.count({
      where: { schoolId, deletedAt: null },
    });

    // 3. Teacher attendance today
    const teacherTodayRaw = await prisma.teacherAttendance.groupBy({
      by: ["status"],
      where: { schoolId, date: today },
      _count: { id: true },
    });

    const teacherTodayPresent =
      teacherTodayRaw.find((s) => s.status === "PRESENT")?._count.id ?? 0;
    const teacherTodayAbsent =
      teacherTodayRaw.find((s) => s.status === "ABSENT")?._count.id ?? 0;
    const teacherTodayLate =
      teacherTodayRaw.find((s) => s.status === "LATE")?._count.id ?? 0;

    const totalTeachers = await prisma.user.count({
      where: {
        schoolId,
        role: { in: ["TEACHER", "HEADTEACHER"] },
        deletedAt: null,
      },
    });

    // 4. Daily attendance trend over the selected period
    const dailyRecords = await prisma.attendance.groupBy({
      by: ["date", "status"],
      where: { schoolId, date: { gte: startDate, lte: today } },
      _count: { id: true },
    });

    // Build date-keyed map
    const trendMap = new Map<
      string,
      { present: number; absent: number; late: number; total: number }
    >();

    // Initialize all dates in range
    for (let i = 0; i < days; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      const key = d.toISOString().split("T")[0];
      trendMap.set(key, { present: 0, absent: 0, late: 0, total: 0 });
    }

    for (const record of dailyRecords) {
      const key = record.date.toISOString().split("T")[0];
      const entry = trendMap.get(key) ?? {
        present: 0,
        absent: 0,
        late: 0,
        total: 0,
      };
      const count = record._count.id;
      if (record.status === "PRESENT") entry.present += count;
      else if (record.status === "ABSENT") entry.absent += count;
      else if (record.status === "LATE") entry.late += count;
      entry.total += count;
      trendMap.set(key, entry);
    }

    const trend = Array.from(trendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, data]) => ({
        date,
        percentage:
          data.total > 0
            ? Math.round(((data.present + data.late) / data.total) * 10000) /
              100
            : 0,
        present: data.present,
        absent: data.absent,
        late: data.late,
        total: data.total,
      }));

    // 5. Average attendance over the period
    const daysWithAttendance = trend.filter((d) => d.total > 0);
    const avgAttendance =
      daysWithAttendance.length > 0
        ? Math.round(
            (daysWithAttendance.reduce((s, d) => s + d.percentage, 0) /
              daysWithAttendance.length) *
              100,
          ) / 100
        : 0;

    return NextResponse.json({
      today: {
        present: todayPresent,
        absent: todayAbsent,
        late: todayLate,
        total: todayTotal,
        percentage:
          todayTotal > 0
            ? Math.round(((todayPresent + todayLate) / todayTotal) * 10000) /
              100
            : 0,
      },
      totalStudents,
      teacherToday: {
        present: teacherTodayPresent,
        absent: teacherTodayAbsent,
        late: teacherTodayLate,
        total: totalTeachers,
      },
      avgAttendance,
      trend,
    });
  } catch (error) {
    console.error("GET /api/headteacher/attendance/dashboard:", error);
    return NextResponse.json(
      { error: "Failed to fetch attendance dashboard" },
      { status: 500 },
    );
  }
}

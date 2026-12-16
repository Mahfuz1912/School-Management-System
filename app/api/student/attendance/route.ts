import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month"); // YYYY-MM format
    const year = searchParams.get("year"); // YYYY format

    const student = await prisma.student.findFirst({
      where: { id: session.userId, deletedAt: null },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // Default: current UTC month; support month=YYYY-MM or year/month query params
    const now = new Date();
    const [monthYearStr, monthNumStr] = month ? month.split("-") : [];
    const targetYear = year
      ? parseInt(year, 10)
      : monthYearStr
        ? parseInt(monthYearStr, 10)
        : now.getUTCFullYear();
    const targetMonth = monthNumStr
      ? parseInt(monthNumStr, 10) - 1
      : now.getUTCMonth();

    const startDate = new Date(Date.UTC(targetYear, targetMonth, 1));
    const endDate = new Date(Date.UTC(targetYear, targetMonth + 1, 0));

    const records = await prisma.attendance.findMany({
      where: {
        studentId: student.id,
        date: { gte: startDate, lte: endDate },
      },
      orderBy: { date: "desc" },
    });

    // Aggregate stats
    const present = records.filter((r) => r.status === "PRESENT").length;
    const absent = records.filter((r) => r.status === "ABSENT").length;
    const late = records.filter((r) => r.status === "LATE").length;
    const total = records.length;

    // Total school days in the month for the student's class/section
    const classAttendanceDays = await prisma.attendance.groupBy({
      by: ["date"],
      where: {
        schoolId: student.schoolId,
        date: { gte: startDate, lte: endDate },
        student: {
          classId: student.classId,
          sectionId: student.sectionId,
        },
      },
    });
    const totalSchoolDays = classAttendanceDays.length;

    return NextResponse.json({
      month: `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`,
      summary: {
        present,
        absent,
        late,
        total,
        totalSchoolDays,
      },
      records: records.map((r) => ({
        date: r.date,
        status: r.status,
      })),
    });
  } catch (error) {
    console.error("GET /api/student/attendance:", error);
    return NextResponse.json(
      { error: "Failed to fetch attendance" },
      { status: 500 },
    );
  }
}

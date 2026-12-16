import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireActiveStaffSession } from "@/lib/tenant";
import { getTodayUtcDate } from "@/lib/utils";

export async function GET() {
  const auth = await requireActiveStaffSession(await getSession(), ["ADMIN"]);
  if (!auth.ok) return auth.response;

  const schoolId = auth.schoolId;

  try {
    const today = getTodayUtcDate();

    const [
      school,
      currentYear,
      activeStudents,
      unrenewedStudents,
      staffCount,
      classCount,
      subjectCount,
      examCount,
      pendingLeaves,
      todayStudentAttendance,
      todayTeacherAttendance,
      paidFees,
      pendingFees,
      recentNotices,
    ] = await Promise.all([
      prisma.school.findUnique({ where: { id: schoolId } }),
      prisma.studyYear.findFirst({ where: { schoolId, isCurrent: true } }),
      prisma.student.count({
        where: { schoolId, deletedAt: null, renewed: true },
      }),
      prisma.student.count({
        where: { schoolId, deletedAt: null, renewed: false },
      }),
      prisma.user.count({
        where: {
          schoolId,
          deletedAt: null,
          role: { in: ["TEACHER", "HEADTEACHER"] },
        },
      }),
      prisma.class.count({ where: { schoolId, deletedAt: null } }),
      prisma.subject.count({ where: { schoolId } }),
      prisma.exam.count({ where: { schoolId } }),
      prisma.leaveApplication.count({ where: { schoolId, status: "PENDING" } }),
      prisma.attendance.groupBy({
        by: ["status"],
        where: { schoolId, date: today },
        _count: { id: true },
      }),
      prisma.teacherAttendance.groupBy({
        by: ["status"],
        where: { schoolId, date: today },
        _count: { id: true },
      }),
      prisma.feeInvoice.aggregate({
        where: { schoolId, status: "PAID", student: { deletedAt: null } },
        _sum: { amount: true },
      }),
      prisma.feeInvoice.aggregate({
        where: { schoolId, status: "PENDING", student: { deletedAt: null } },
        _sum: { amount: true },
      }),
      prisma.notice.findMany({
        where: { schoolId },
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          targetRole: true,
          createdAt: true,
        },
      }),
    ]);

    const studentPresent =
      todayStudentAttendance.find((s) => s.status === "PRESENT")?._count.id ?? 0;
    const studentAbsent =
      todayStudentAttendance.find((s) => s.status === "ABSENT")?._count.id ?? 0;
    const studentLate =
      todayStudentAttendance.find((s) => s.status === "LATE")?._count.id ?? 0;

    const teacherPresent =
      todayTeacherAttendance.find((s) => s.status === "PRESENT")?._count.id ?? 0;
    const teacherLate =
      todayTeacherAttendance.find((s) => s.status === "LATE")?._count.id ?? 0;

    return NextResponse.json({
      school,
      currentYear,
      counts: {
        activeStudents,
        unrenewedStudents,
        staffCount,
        classCount,
        subjectCount,
        examCount,
        pendingLeaves,
      },
      attendanceToday: {
        studentPresent,
        studentAbsent,
        studentLate,
        studentTotal: studentPresent + studentAbsent + studentLate,
        teacherCheckedIn: teacherPresent + teacherLate,
      },
      fees: {
        collected: paidFees._sum.amount ?? 0,
        pending: pendingFees._sum.amount ?? 0,
      },
      recentNotices,
    });
  } catch (error) {
    console.error("GET /api/admin/dashboard:", error);
    return NextResponse.json(
      { error: "Failed to load admin dashboard" },
      { status: 500 },
    );
  }
}

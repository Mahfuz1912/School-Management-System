import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireActiveStudentSession } from "@/lib/tenant";
import { getTodayUtcDate } from "@/lib/utils";
import {
  selectPreferredGradeSystem,
  summarizeExamSubjects,
} from "@/lib/grading";

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export async function GET() {
  const auth = await requireActiveStudentSession(await getSession());
  if (!auth.ok) return auth.response;
  const session = auth.session;

  try {
    const student = await prisma.student.findFirst({
      where: { id: session.userId, deletedAt: null },
      select: {
        id: true,
        schoolId: true,
        classId: true,
        sectionId: true,
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth();
    const monthStart = new Date(Date.UTC(year, month, 1));
    const monthEnd = new Date(Date.UTC(year, month + 1, 0));
    const todayDate = getTodayUtcDate();
    const todayDayOfWeek = now.getDay();

    const [
      monthAttendance,
      todayAttendance,
      publishedMarks,
      gradeSystems,
      feeInvoices,
      todayRoutines,
      recentNotices,
    ] = await Promise.all([
      prisma.attendance.findMany({
        where: {
          studentId: student.id,
          date: { gte: monthStart, lte: monthEnd },
        },
        select: { status: true },
      }),
      prisma.attendance.findUnique({
        where: {
          studentId_date: {
            studentId: student.id,
            date: todayDate,
          },
        },
        select: { status: true },
      }),
      prisma.examMark.findMany({
        where: {
          studentId: student.id,
          exam: { isPublished: true },
        },
        include: { subject: true, exam: true },
        orderBy: { exam: { date: "desc" } },
      }),
      prisma.gradeSystem.findMany({
        where: { schoolId: student.schoolId },
        include: { rules: { orderBy: { minMarks: "desc" } } },
      }),
      prisma.feeInvoice.findMany({
        where: { studentId: student.id },
        select: { amount: true, status: true },
      }),
      prisma.classRoutine.findMany({
        where: {
          classId: student.classId,
          sectionId: student.sectionId,
          dayOfWeek: todayDayOfWeek,
        },
        include: {
          subject: { select: { name: true } },
          teacher: { select: { fullName: true, googleEmail: true } },
        },
        orderBy: { startTime: "asc" },
      }),
      prisma.notice.findMany({
        where: {
          schoolId: student.schoolId,
          targetRole: { in: ["ALL", "STUDENT"] },
        },
        include: {
          postedByUser: {
            select: { fullName: true, googleEmail: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 3,
      }),
    ]);

    const present = monthAttendance.filter((a) => a.status === "PRESENT").length;
    const absent = monthAttendance.filter((a) => a.status === "ABSENT").length;
    const late = monthAttendance.filter((a) => a.status === "LATE").length;
    const total = monthAttendance.length;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : null;

    // Group latest published exam only
    let latestResult: {
      examName: string;
      examDate: Date;
      overallGrade: string;
      overallGpa: number | null;
      overallPercentage: number;
      subjectCount: number;
    } | null = null;

    if (publishedMarks.length > 0) {
      const latestExamId = publishedMarks[0].examId;
      const latestExamMarks = publishedMarks.filter(
        (m) => m.examId === latestExamId,
      );
      const activeGradeSystem = selectPreferredGradeSystem(gradeSystems);
      const summary = summarizeExamSubjects(
        latestExamMarks.map((m) => ({
          subjectName: m.subject.name,
          marksObtained: m.marksObtained,
          totalMarks: m.totalMarks,
        })),
        activeGradeSystem,
      );
      latestResult = {
        examName: latestExamMarks[0].exam.name,
        examDate: latestExamMarks[0].exam.date,
        overallGrade: summary.overallGrade,
        overallGpa: summary.overallGpa,
        overallPercentage: summary.overallPercentage,
        subjectCount: latestExamMarks.length,
      };
    }

    const pendingInvoices = feeInvoices.filter((f) => f.status === "PENDING");
    const paidInvoices = feeInvoices.filter((f) => f.status === "PAID");

    return NextResponse.json({
      attendance: {
        present,
        absent,
        late,
        total,
        rate,
        todayStatus: todayAttendance?.status ?? null,
      },
      latestResult,
      fees: {
        totalPending: pendingInvoices.reduce((s, f) => s + f.amount, 0),
        pendingCount: pendingInvoices.length,
        totalPaid: paidInvoices.reduce((s, f) => s + f.amount, 0),
      },
      todaySchedule: {
        day: DAYS[todayDayOfWeek] ?? "Today",
        periods: todayRoutines.map((r) => ({
          id: r.id,
          startTime: r.startTime,
          endTime: r.endTime,
          subject: r.subject.name,
          teacher: r.teacher.fullName || r.teacher.googleEmail || "—",
        })),
      },
      recentNotices: recentNotices.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        createdAt: n.createdAt,
        postedBy:
          n.postedByUser.fullName ?? n.postedByUser.googleEmail ?? "System",
      })),
    });
  } catch (error) {
    console.error("GET /api/student/dashboard:", error);
    return NextResponse.json(
      { error: "Failed to load dashboard overview" },
      { status: 500 },
    );
  }
}

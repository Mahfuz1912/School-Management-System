import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  getAuthenticatedParentPhone,
  getPhoneVariants,
} from "@/lib/parent-auth";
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

function parseMonthBounds(monthParam: string | null) {
  const now = new Date();
  let targetYear = now.getUTCFullYear();
  let targetMonth = now.getUTCMonth();

  if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
    const [yStr, mStr] = monthParam.split("-");
    const parsedY = parseInt(yStr, 10);
    const parsedM = parseInt(mStr, 10) - 1;
    if (
      !Number.isNaN(parsedY) &&
      !Number.isNaN(parsedM) &&
      parsedM >= 0 &&
      parsedM <= 11
    ) {
      targetYear = parsedY;
      targetMonth = parsedM;
    }
  }

  return {
    monthKey: `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`,
    startDate: new Date(Date.UTC(targetYear, targetMonth, 1)),
    endDate: new Date(Date.UTC(targetYear, targetMonth + 1, 0)),
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  try {
    const { studentId } = await params;

    const phone = await getAuthenticatedParentPhone(request);
    if (!phone) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const phoneVariants = getPhoneVariants(phone);

    const student = await prisma.student.findFirst({
      where: {
        id: studentId,
        deletedAt: null,
        guardianPhoneNumber: { in: phoneVariants },
      },
      select: {
        id: true,
        schoolId: true,
        studentIdNumber: true,
        fullName: true,
        photoUrl: true,
        fatherName: true,
        motherName: true,
        bloodGroup: true,
        guardianPhoneNumber: true,
        admissionYear: true,
        classId: true,
        sectionId: true,
        school: { select: { name: true, eiin: true, address: true, slug: true } },
        class: { select: { name: true } },
        section: { select: { name: true } },
      },
    });

    if (!student) {
      return NextResponse.json(
        { error: "Student not found or not linked to this phone number" },
        { status: 404 },
      );
    }

    const monthParam = request.nextUrl.searchParams.get("month");
    const { monthKey, startDate, endDate } = parseMonthBounds(monthParam);

    const [
      examMarks,
      gradeSystems,
      allFeeInvoices,
      attendanceRecords,
      routines,
    ] = await Promise.all([
      prisma.examMark.findMany({
        where: {
          schoolId: student.schoolId,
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
        where: { schoolId: student.schoolId, studentId: student.id },
        orderBy: [{ status: "asc" }, { dueDate: "desc" }],
      }),
      prisma.attendance.findMany({
        where: {
          schoolId: student.schoolId,
          studentId: student.id,
          date: { gte: startDate, lte: endDate },
        },
        orderBy: { date: "desc" },
        select: { date: true, status: true },
      }),
      prisma.classRoutine.findMany({
        where: {
          schoolId: student.schoolId,
          classId: student.classId,
          sectionId: student.sectionId,
        },
        include: {
          subject: { select: { name: true } },
          teacher: { select: { fullName: true, googleEmail: true } },
        },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      }),
    ]);
    const school = student.school;

    const activeGradeSystem = selectPreferredGradeSystem(gradeSystems);

    const examMap = new Map<
      string,
      {
        examId: string;
        examName: string;
        examDate: Date;
        subjects: {
          subjectName: string;
          marksObtained: number;
          totalMarks: number;
        }[];
      }
    >();

    for (const mark of examMarks) {
      const existing = examMap.get(mark.examId) ?? {
        examId: mark.examId,
        examName: mark.exam.name,
        examDate: mark.exam.date,
        subjects: [],
      };
      existing.subjects.push({
        subjectName: mark.subject.name,
        marksObtained: mark.marksObtained,
        totalMarks: mark.totalMarks,
      });
      examMap.set(mark.examId, existing);
    }

    const exams = Array.from(examMap.values()).map((e) => {
      const summary = summarizeExamSubjects(e.subjects, activeGradeSystem);
      return {
        examId: e.examId,
        examName: e.examName,
        examDate: e.examDate,
        ...summary,
      };
    });

    const present = attendanceRecords.filter(
      (r) => r.status === "PRESENT",
    ).length;
    const absent = attendanceRecords.filter(
      (r) => r.status === "ABSENT",
    ).length;
    const late = attendanceRecords.filter((r) => r.status === "LATE").length;
    const total = present + absent + late;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : null;

    const totalPaid = allFeeInvoices
      .filter((f) => f.status === "PAID")
      .reduce((s, f) => s + f.amount, 0);
    const totalPending = allFeeInvoices
      .filter((f) => f.status === "PENDING")
      .reduce((s, f) => s + f.amount, 0);

    const routine = DAYS.map((day, dayOfWeek) => ({
      day,
      dayOfWeek,
      periods: routines
        .filter((r) => r.dayOfWeek === dayOfWeek)
        .map((r) => ({
          id: r.id,
          startTime: r.startTime,
          endTime: r.endTime,
          subject: r.subject.name,
          teacher: r.teacher.fullName || r.teacher.googleEmail || "—",
        })),
    }));

    return NextResponse.json({
      student: {
        id: student.id,
        studentIdNumber: student.studentIdNumber,
        fullName: student.fullName,
        photoUrl: student.photoUrl,
        fatherName: student.fatherName,
        motherName: student.motherName,
        bloodGroup: student.bloodGroup,
        guardianPhoneNumber: student.guardianPhoneNumber,
        admissionYear: student.admissionYear,
        className: student.class.name,
        sectionName: student.section.name,
      },
      school,
      exams,
      attendance: {
        month: monthKey,
        present,
        absent,
        late,
        total,
        rate,
        records: attendanceRecords.map((r) => ({
          date: r.date,
          status: r.status,
        })),
      },
      fees: {
        totalPaid,
        totalPending,
        invoices: allFeeInvoices.slice(0, 50),
      },
      routine,
    });
  } catch (error) {
    console.error("GET /api/parent/student/[studentId]:", error);
    return NextResponse.json(
      { error: "Failed to fetch student details" },
      { status: 500 },
    );
  }
}

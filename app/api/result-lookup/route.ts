import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { checkRateLimitDistributed } from "@/lib/utils";
import {
  selectPreferredGradeSystem,
  summarizeExamSubjects,
} from "@/lib/grading";

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    if (!(await checkRateLimitDistributed(`result-lookup:${ip}`, 15, 5 * 60 * 1000))) {
      return NextResponse.json(
        { error: "Too many lookup requests. Please wait a few minutes." },
        { status: 429 },
      );
    }

    const body = await request.json();
    const { phone, studentId, classId, sectionId, schoolSlug } = body as {
      phone: string;
      studentId: string;
      classId: string;
      sectionId: string;
      schoolSlug?: string;
    };

    if (!phone || !studentId || !classId || !sectionId) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 },
      );
    }

    const cleaned = phone.replace(/\D/g, "");
    let formatted = phone;
    if (cleaned.startsWith("0")) formatted = `+880${cleaned.slice(1)}`;
    else if (cleaned.startsWith("880")) formatted = `+${cleaned}`;
    else formatted = `+${cleaned}`;

    const normalizedSlug = schoolSlug?.trim().toLowerCase();

    const student = await prisma.student.findFirst({
      where: {
        studentIdNumber: studentId.trim(),
        classId,
        sectionId,
        deletedAt: null,
        school: {
          ...(normalizedSlug ? { slug: normalizedSlug } : {}),
          status: { in: ["TRIAL", "ACTIVE"] },
        },
        OR: [
          { guardianPhoneNumber: phone.trim() },
          { guardianPhoneNumber: formatted },
        ],
      },
      select: {
        id: true,
        schoolId: true,
        studentIdNumber: true,
        fullName: true,
        class: { select: { name: true } },
        section: { select: { name: true } },
      },
    });

    if (!student) {
      return NextResponse.json(
        { error: "No student found matching these details" },
        { status: 404 },
      );
    }

    const [examMarks, gradeSystems] = await Promise.all([
      prisma.examMark.findMany({
        where: {
          studentId: student.id,
          exam: { isPublished: true },
        },
        include: {
          subject: true,
          exam: { include: { examType: true } },
        },
        orderBy: { exam: { date: "desc" } },
      }),
      prisma.gradeSystem.findMany({
        where: { schoolId: student.schoolId },
        include: { rules: { orderBy: { minMarks: "desc" } } },
      }),
    ]);

    const activeGradeSystem = selectPreferredGradeSystem(gradeSystems);

    const examMap = new Map<
      string,
      {
        examId: string;
        examName: string;
        examDate: Date;
        examType: string;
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
        examType: mark.exam.examType?.name ?? "",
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
        examType: e.examType,
        ...summary,
      };
    });

    const now = new Date();
    const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));

    const attendanceRecords = await prisma.attendance.findMany({
      where: {
        studentId: student.id,
        date: { gte: startDate, lte: endDate },
      },
    });

    const present = attendanceRecords.filter(
      (r) => r.status === "PRESENT",
    ).length;
    const absent = attendanceRecords.filter(
      (r) => r.status === "ABSENT",
    ).length;
    const late = attendanceRecords.filter((r) => r.status === "LATE").length;

    return NextResponse.json({
      student: {
        studentIdNumber: student.studentIdNumber,
        fullName: student.fullName,
        className: student.class.name,
        sectionName: student.section.name,
      },
      exams,
      attendance: {
        present,
        absent,
        late,
        total: present + absent + late,
      },
    });
  } catch (error) {
    console.error("POST /api/result-lookup:", error);
    return NextResponse.json(
      { error: "Failed to fetch results" },
      { status: 500 },
    );
  }
}

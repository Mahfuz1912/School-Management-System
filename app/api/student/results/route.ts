import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const student = await prisma.student.findFirst({
      where: { id: session.userId, deletedAt: null },
      include: {
        class: true,
        section: true,
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const examMarks = await prisma.examMark.findMany({
      where: { studentId: student.id },
      include: { subject: true, exam: true },
      orderBy: { exam: { date: "desc" } },
    });

    // Group by exam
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
          percentage: number;
        }[];
        totalObtained: number;
        totalPossible: number;
        overallPercentage: number;
      }
    >();

    for (const mark of examMarks) {
      const existing = examMap.get(mark.examId) ?? {
        examId: mark.examId,
        examName: mark.exam.name,
        examDate: mark.exam.date,
        subjects: [],
        totalObtained: 0,
        totalPossible: 0,
        overallPercentage: 0,
      };
      const pct =
        mark.totalMarks > 0
          ? Math.round((mark.marksObtained / mark.totalMarks) * 10000) / 100
          : 0;
      existing.subjects.push({
        subjectName: mark.subject.name,
        marksObtained: mark.marksObtained,
        totalMarks: mark.totalMarks,
        percentage: pct,
      });
      existing.totalObtained += mark.marksObtained;
      existing.totalPossible += mark.totalMarks;
      examMap.set(mark.examId, existing);
    }

    const exams = Array.from(examMap.values()).map((e) => ({
      ...e,
      overallPercentage:
        e.totalPossible > 0
          ? Math.round((e.totalObtained / e.totalPossible) * 10000) / 100
          : 0,
    }));

    return NextResponse.json({
      student: {
        fullName: student.fullName,
        studentIdNumber: student.studentIdNumber,
        className: student.class.name,
        sectionName: student.section.name,
      },
      exams,
    });
  } catch (error) {
    console.error("GET /api/student/results:", error);
    return NextResponse.json(
      { error: "Failed to fetch results" },
      { status: 500 },
    );
  }
}

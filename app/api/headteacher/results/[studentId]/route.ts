import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  const session = await getSession();
  if (session?.role !== "HEADTEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { studentId } = await params;

    const student = await prisma.student.findFirst({
      where: { id: studentId, deletedAt: null },
      include: {
        class: true,
        section: true,
        examMarks: {
          include: { subject: true, exam: true },
          orderBy: { exam: { date: "desc" } },
        },
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // Group marks by exam
    const examMap = new Map<
      string,
      {
        examId: string;
        examName: string;
        examDate: Date;
        subjects: {
          subjectId: string;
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

    for (const mark of student.examMarks) {
      const existing = examMap.get(mark.examId) ?? {
        examId: mark.examId,
        examName: mark.exam.name,
        examDate: mark.exam.date,
        subjects: [],
        totalObtained: 0,
        totalPossible: 0,
        overallPercentage: 0,
      };
      existing.subjects.push({
        subjectId: mark.subjectId,
        subjectName: mark.subject.name,
        marksObtained: mark.marksObtained,
        totalMarks: mark.totalMarks,
        percentage:
          mark.totalMarks > 0
            ? Math.round((mark.marksObtained / mark.totalMarks) * 10000) / 100
            : 0,
      });
      existing.totalObtained += mark.marksObtained;
      existing.totalPossible += mark.totalMarks;
      examMap.set(mark.examId, existing);
    }

    // Compute overall percentages
    const exams = Array.from(examMap.values()).map((e) => ({
      ...e,
      overallPercentage:
        e.totalPossible > 0
          ? Math.round((e.totalObtained / e.totalPossible) * 10000) / 100
          : 0,
    }));

    // Compute per-subject averages across all exams
    const subjectAvgMap = new Map<
      string,
      {
        name: string;
        totalObtained: number;
        totalPossible: number;
        count: number;
      }
    >();

    for (const exam of exams) {
      for (const s of exam.subjects) {
        const existing = subjectAvgMap.get(s.subjectId) ?? {
          name: s.subjectName,
          totalObtained: 0,
          totalPossible: 0,
          count: 0,
        };
        existing.totalObtained += s.marksObtained;
        existing.totalPossible += s.totalMarks;
        existing.count += 1;
        subjectAvgMap.set(s.subjectId, existing);
      }
    }

    const subjectAverages = Array.from(subjectAvgMap.values()).map((s) => ({
      name: s.name,
      average:
        s.totalPossible > 0
          ? Math.round((s.totalObtained / s.totalPossible) * 10000) / 100
          : 0,
      examsCount: s.count,
    }));

    return NextResponse.json({
      student: {
        id: student.id,
        studentIdNumber: student.studentIdNumber,
        fullName: student.fullName,
        class: student.class.name,
        section: student.section.name,
        admissionYear: student.admissionYear,
      },
      exams,
      subjectAverages,
    });
  } catch (error) {
    console.error("GET /api/headteacher/results/[studentId]:", error);
    return NextResponse.json(
      { error: "Failed to fetch student performance" },
      { status: 500 },
    );
  }
}

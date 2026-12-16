import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  selectPreferredGradeSystem,
  summarizeExamSubjects,
} from "@/lib/grading";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  const session = await getSession();
  if (session?.role !== "HEADTEACHER" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const { studentId } = await params;

    const [student, gradeSystems, school] = await Promise.all([
      prisma.student.findFirst({
        where: { id: studentId, schoolId, deletedAt: null },
        include: {
          class: true,
          section: true,
          examMarks: {
            include: { subject: true, exam: true },
            orderBy: { exam: { date: "desc" } },
          },
        },
      }),
      prisma.gradeSystem.findMany({
        where: { schoolId },
        include: { rules: { orderBy: { minMarks: "desc" } } },
      }),
      prisma.school.findUnique({
        where: { id: schoolId },
        select: { name: true, eiin: true, address: true },
      }),
    ]);

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const activeGradeSystem = selectPreferredGradeSystem(gradeSystems);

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
        }[];
      }
    >();

    for (const mark of student.examMarks) {
      const existing = examMap.get(mark.examId) ?? {
        examId: mark.examId,
        examName: mark.exam.name,
        examDate: mark.exam.date,
        subjects: [],
      };
      existing.subjects.push({
        subjectId: mark.subjectId,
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
      school,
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

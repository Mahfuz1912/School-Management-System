import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  selectPreferredGradeSystem,
  summarizeExamSubjects,
} from "@/lib/grading";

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

    const [examMarks, gradeSystems] = await Promise.all([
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
    ]);

    const activeGradeSystem = selectPreferredGradeSystem(gradeSystems);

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

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { resolveGrade, selectPreferredGradeSystem } from "@/lib/grading";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "HEADTEACHER" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId");
    const sectionId = searchParams.get("sectionId");
    const examId = searchParams.get("examId");
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)),
    );

    // Get all classes, sections, exams, and grade systems
    const [allClasses, allSections, allExams, gradeSystems] = await Promise.all([
      prisma.class.findMany({
        where: { schoolId, deletedAt: null },
        orderBy: { name: "asc" },
      }),
      prisma.section.findMany({
        where: { schoolId, deletedAt: null },
        include: { class: { select: { id: true, name: true } } },
        orderBy: { name: "asc" },
      }),
      prisma.exam.findMany({
        where: { schoolId },
        include: { class: { select: { id: true, name: true } } },
        orderBy: { date: "desc" },
      }),
      prisma.gradeSystem.findMany({
        where: { schoolId },
        include: { rules: { orderBy: { minMarks: "desc" } } },
      }),
    ]);

    const activeGradeSystem = selectPreferredGradeSystem(gradeSystems);

    if (!classId || !sectionId) {
      return NextResponse.json({
        classes: allClasses,
        sections: allSections,
        exams: allExams.map((e) => ({
          id: e.id,
          name: e.name,
          date: e.date,
          classId: e.classId,
          className: e.class.name,
        })),
        students: [],
        total: 0,
        page,
        totalPages: 0,
      });
    }

    // Build the where clause for students
    const studentWhere = {
      schoolId,
      classId,
      sectionId,
      deletedAt: null as null,
    };

    // Get students with their aggregate marks
    const [students, total] = await Promise.all([
      prisma.student.findMany({
        where: studentWhere,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { fullName: "asc" },
        include: {
          examMarks: examId
            ? { where: { examId }, include: { subject: true, exam: true } }
            : { include: { subject: true, exam: true } },
        },
      }),
      prisma.student.count({ where: studentWhere }),
    ]);

    const studentResults = students.map((student) => {
      const subjectMap = new Map<
        string,
        {
          subjectName: string;
          marks: { examName: string; obtained: number; total: number }[];
        }
      >();

      for (const mark of student.examMarks) {
        const existing = subjectMap.get(mark.subjectId) ?? {
          subjectName: mark.subject.name,
          marks: [],
        };
        existing.marks.push({
          examName: mark.exam.name,
          obtained: mark.marksObtained,
          total: mark.totalMarks,
        });
        subjectMap.set(mark.subjectId, existing);
      }

      const subjects = Array.from(subjectMap.values());
      const totalObtained = student.examMarks.reduce(
        (s, m) => s + m.marksObtained,
        0,
      );
      const totalPossible = student.examMarks.reduce(
        (s, m) => s + m.totalMarks,
        0,
      );

      const percentage =
        totalPossible > 0
          ? Math.round((totalObtained / totalPossible) * 10000) / 100
          : 0;
      const grade =
        totalPossible > 0
          ? resolveGrade(percentage, activeGradeSystem.rules).letter
          : "—";

      return {
        id: student.id,
        studentIdNumber: student.studentIdNumber,
        fullName: student.fullName,
        subjects,
        totalObtained,
        totalPossible,
        percentage,
        grade,
      };
    });

    return NextResponse.json({
      classes: allClasses,
      sections: allSections,
      exams: allExams.map((e) => ({
        id: e.id,
        name: e.name,
        date: e.date,
        classId: e.classId,
        className: e.class.name,
      })),
      students: studentResults,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("GET /api/headteacher/results:", error);
    return NextResponse.json(
      { error: "Failed to fetch results" },
      { status: 500 },
    );
  }
}

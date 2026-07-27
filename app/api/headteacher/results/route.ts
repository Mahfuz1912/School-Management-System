import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "HEADTEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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

    // Get all classes, sections, and exams for the filter dropdowns
    const [allClasses, allSections, allExams] = await Promise.all([
      prisma.class.findMany({
        where: { deletedAt: null },
        orderBy: { name: "asc" },
      }),
      prisma.section.findMany({
        where: { deletedAt: null },
        include: { class: { select: { id: true, name: true } } },
        orderBy: { name: "asc" },
      }),
      prisma.exam.findMany({
        include: { class: { select: { id: true, name: true } } },
        orderBy: { date: "desc" },
      }),
    ]);

    if (!classId || !sectionId) {
      return NextResponse.json({
        classes: allClasses,
        sections: allSections,
        exams: allExams.map((e) => ({
          id: e.id,
          name: e.name,
          date: e.date,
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

      return {
        id: student.id,
        studentIdNumber: student.studentIdNumber,
        fullName: student.fullName,
        subjects,
        totalObtained,
        totalPossible,
        percentage:
          totalPossible > 0
            ? Math.round((totalObtained / totalPossible) * 10000) / 100
            : 0,
      };
    });

    return NextResponse.json({
      classes: allClasses,
      sections: allSections,
      exams: allExams.map((e) => ({
        id: e.id,
        name: e.name,
        date: e.date,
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

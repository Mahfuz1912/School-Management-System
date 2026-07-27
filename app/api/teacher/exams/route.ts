import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const assignments = await prisma.teacherSubjectClass.findMany({
      where: { teacherId: session.userId },
      select: { classId: true, subjectId: true, sectionId: true },
    });

    const classIds = [...new Set(assignments.map((a) => a.classId))];

    if (classIds.length === 0) {
      return NextResponse.json({ exams: [], subjects: [], combos: [] });
    }

    const exams = await prisma.exam.findMany({
      where: { classId: { in: classIds } },
      include: {
        class: true,
        examType: true,
        examMarks: {
          select: { subjectId: true },
        },
      },
      orderBy: { date: "desc" },
    });

    const subjectIds = [...new Set(assignments.map((a) => a.subjectId))];
    const subjects = await prisma.subject.findMany({
      where: { id: { in: subjectIds } },
    });

    const sectionIds = [...new Set(assignments.map((a) => a.sectionId))];
    const sections = await prisma.section.findMany({
      where: { id: { in: sectionIds } },
      select: { id: true, name: true },
    });
    const sectionMap = new Map(sections.map((s) => [s.id, s.name]));

    const combos = assignments.map((a) => ({
      classId: a.classId,
      sectionId: a.sectionId,
      sectionName: sectionMap.get(a.sectionId) ?? a.sectionId,
      subjectId: a.subjectId,
    }));

    return NextResponse.json({
      exams: exams.map((e) => ({
        id: e.id,
        name: e.name,
        date: e.date,
        classId: e.classId,
        className: e.class.name,
        examType: e.examType?.name ?? null,
        marksEntered: e.examMarks.map((m) => m.subjectId),
      })),
      subjects: subjects.map((s) => ({ id: s.id, name: s.name })),
      combos,
    });
  } catch (error) {
    console.error("GET /api/teacher/exams:", error);
    return NextResponse.json(
      { error: "Failed to fetch exams" },
      { status: 500 },
    );
  }
}

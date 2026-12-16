import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireActiveStaffSession } from "@/lib/tenant";
import {
  selectPreferredGradeSystem,
  summarizeExamSubjects,
} from "@/lib/grading";

export async function GET(request: NextRequest) {
  const auth = await requireActiveStaffSession(await getSession(), ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const schoolId = auth.schoolId;

  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId");
    const sectionId = searchParams.get("sectionId");
    const examId = searchParams.get("examId");
    const gradeSystemId = searchParams.get("gradeSystemId");

    const [classes, sections, exams, gradeSystems, school] = await Promise.all([
      prisma.class.findMany({
        where: { schoolId, deletedAt: null },
        orderBy: { name: "asc" },
      }),
      prisma.section.findMany({
        where: { schoolId, deletedAt: null },
        orderBy: { name: "asc" },
      }),
      prisma.exam.findMany({
        where: { schoolId },
        include: {
          class: { select: { id: true, name: true } },
          examType: { select: { id: true, name: true } },
        },
        orderBy: { date: "desc" },
      }),
      prisma.gradeSystem.findMany({
        where: { schoolId },
        include: { rules: { orderBy: { minMarks: "desc" } } },
        orderBy: { type: "asc" },
      }),
      prisma.school.findUnique({
        where: { id: schoolId },
        select: {
          name: true,
          eiin: true,
          address: true,
          principalName: true,
        },
      }),
    ]);

    if (!classId || !sectionId || !examId) {
      return NextResponse.json({
        classes,
        sections,
        exams,
        gradeSystems,
        subjects: [],
        results: [],
        activeGradeSystem: selectPreferredGradeSystem(gradeSystems),
        school,
      });
    }

    const selectedExam = exams.find((e) => e.id === examId) ?? null;
    if (!selectedExam) {
      return NextResponse.json(
        { error: "Selected exam does not belong to this school" },
        { status: 404 },
      );
    }

    const activeGradeSystem =
      (gradeSystemId
        ? gradeSystems.find((g) => g.id === gradeSystemId)
        : undefined) ?? selectPreferredGradeSystem(gradeSystems);

    const [students, subjects, marks] = await Promise.all([
      prisma.student.findMany({
        where: { schoolId, classId, sectionId, deletedAt: null },
        orderBy: [{ classRoll: "asc" }, { fullName: "asc" }],
        select: {
          id: true,
          studentIdNumber: true,
          fullName: true,
          classRoll: true,
        },
      }),
      prisma.subject.findMany({
        where: { schoolId, classId },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
      prisma.examMark.findMany({
        where: {
          schoolId,
          examId,
          student: { classId, sectionId, deletedAt: null },
        },
      }),
    ]);

    const markLookup = new Map<
      string,
      { marksObtained: number; totalMarks: number }
    >();
    for (const m of marks) {
      markLookup.set(`${m.studentId}:${m.subjectId}`, {
        marksObtained: m.marksObtained,
        totalMarks: m.totalMarks,
      });
    }

    const rows = students.map((student) => {
      const enteredSubjects: {
        subjectId: string;
        marksObtained: number;
        totalMarks: number;
      }[] = [];

      const subjectCells: Record<
        string,
        {
          marksObtained: number | null;
          totalMarks: number | null;
          grade: string | null;
        }
      > = {};

      for (const sub of subjects) {
        const found = markLookup.get(`${student.id}:${sub.id}`);
        if (found) {
          enteredSubjects.push({
            subjectId: sub.id,
            marksObtained: found.marksObtained,
            totalMarks: found.totalMarks,
          });
        }
      }

      const summary = summarizeExamSubjects(enteredSubjects, activeGradeSystem);
      for (const gs of summary.subjects) {
        subjectCells[gs.subjectId] = {
          marksObtained: gs.marksObtained,
          totalMarks: gs.totalMarks,
          grade: gs.grade,
        };
      }
      for (const sub of subjects) {
        if (!subjectCells[sub.id]) {
          subjectCells[sub.id] = {
            marksObtained: null,
            totalMarks: null,
            grade: null,
          };
        }
      }

      return {
        studentId: student.id,
        studentIdNumber: student.studentIdNumber,
        fullName: student.fullName,
        classRoll: student.classRoll,
        subjectCells,
        totalObtained: summary.totalObtained,
        totalPossible: summary.totalPossible,
        overallPercentage: summary.overallPercentage,
        overallGrade: summary.overallGrade,
        overallGpa: summary.overallGpa,
        passed: summary.passed,
        hasMarks: enteredSubjects.length > 0,
      };
    });

    const rankedCandidates = [...rows]
      .filter((r) => r.hasMarks)
      .sort((a, b) => {
        if (a.passed !== b.passed) return a.passed ? -1 : 1;
        if (b.totalObtained !== a.totalObtained)
          return b.totalObtained - a.totalObtained;
        return b.overallPercentage - a.overallPercentage;
      });

    const rankMap = new Map<string, number>();
    rankedCandidates.forEach((r, idx) => {
      if (r.passed) rankMap.set(r.studentId, idx + 1);
    });

    const results = rows.map((r) => ({
      ...r,
      meritRank: rankMap.get(r.studentId) ?? null,
    }));

    return NextResponse.json({
      classes,
      sections,
      exams,
      gradeSystems,
      subjects,
      results,
      activeGradeSystem,
      selectedExam,
      school,
    });
  } catch (error) {
    console.error("GET /api/admin/result-making:", error);
    return NextResponse.json(
      { error: "Failed to compute results" },
      { status: 500 },
    );
  }
}

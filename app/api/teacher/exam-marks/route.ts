import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const examId = searchParams.get("examId");
    const subjectId = searchParams.get("subjectId");
    const sectionId = searchParams.get("sectionId");

    if (!examId || !subjectId || !sectionId) {
      return NextResponse.json(
        { error: "examId, subjectId, and sectionId are required" },
        { status: 400 },
      );
    }

    // Verify this teacher is assigned to this subject/class
    const exam = await prisma.exam.findUnique({ where: { id: examId } });
    if (!exam) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }

    const assignment = await prisma.teacherSubjectClass.findFirst({
      where: {
        teacherId: session.userId,
        subjectId,
        classId: exam.classId,
        sectionId,
      },
    });

    if (!assignment) {
      return NextResponse.json(
        { error: "You are not assigned to teach this subject in this class" },
        { status: 403 },
      );
    }

    // Get students in this section
    const students = await prisma.student.findMany({
      where: { classId: exam.classId, sectionId, deletedAt: null },
      orderBy: { classRoll: "asc" },
    });

    // Get existing marks
    const existingMarks = await prisma.examMark.findMany({
      where: {
        examId,
        subjectId,
        studentId: { in: students.map((s) => s.id) },
      },
    });

    const marksMap = new Map(existingMarks.map((m) => [m.studentId, m]));

    const result = students.map((s) => ({
      studentId: s.id,
      fullName: s.fullName,
      studentIdNumber: s.studentIdNumber,
      classRoll: s.classRoll,
      marksObtained: marksMap.get(s.id)?.marksObtained ?? null,
      totalMarks: marksMap.get(s.id)?.totalMarks ?? 100,
      examMarkId: marksMap.get(s.id)?.id ?? null,
    }));

    return NextResponse.json({
      examId,
      subjectId,
      sectionId,
      students: result,
    });
  } catch (error) {
    console.error("GET /api/teacher/exam-marks:", error);
    return NextResponse.json(
      { error: "Failed to fetch marks" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "TEACHER" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const body = await request.json();
    const { examId, subjectId, sectionId, entries } = body as {
      examId: string;
      subjectId: string;
      sectionId: string;
      entries: {
        studentId: string;
        marksObtained: number;
        totalMarks: number;
      }[];
    };

    if (!examId || !subjectId || !sectionId || !entries?.length) {
      return NextResponse.json(
        { error: "examId, subjectId, sectionId, and entries are required" },
        { status: 400 },
      );
    }

    // Verify teacher assignment
    const exam = await prisma.exam.findUnique({ where: { id: examId } });
    if (!exam) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }

    const assignment = await prisma.teacherSubjectClass.findFirst({
      where: {
        teacherId: session.userId,
        subjectId,
        classId: exam.classId,
        sectionId,
      },
    });

    if (!assignment) {
      return NextResponse.json(
        { error: "You are not assigned to teach this subject in this class" },
        { status: 403 },
      );
    }

    // Validate marks
    for (const entry of entries) {
      if (entry.marksObtained < 0 || entry.marksObtained > entry.totalMarks) {
        return NextResponse.json(
          {
            error: `Invalid marks for student ${entry.studentId}: ${entry.marksObtained}/${entry.totalMarks}`,
          },
          { status: 400 },
        );
      }
    }

    // Upsert marks
    const results = await Promise.all(
      entries.map(async (entry) => {
        const existing = await prisma.examMark.findUnique({
          where: {
            examId_studentId_subjectId: {
              examId,
              studentId: entry.studentId,
              subjectId,
            },
          },
        });

        if (existing) {
          if (
            existing.marksObtained !== entry.marksObtained ||
            existing.totalMarks !== entry.totalMarks
          ) {
            // Audit log for edits
            await prisma.examMarkLog.create({
              data: {
                schoolId,
                examMarkId: existing.id,
                previousMarksObtained: existing.marksObtained,
                previousTotalMarks: existing.totalMarks,
                newMarksObtained: entry.marksObtained,
                newTotalMarks: entry.totalMarks,
                changedByTeacherId: session.userId,
              },
            });
            return prisma.examMark.update({
              where: { id: existing.id },
              data: {
                marksObtained: entry.marksObtained,
                totalMarks: entry.totalMarks,
              },
            });
          }
          return existing;
        }

        return prisma.examMark.create({
          data: {
            schoolId,
            examId,
            studentId: entry.studentId,
            subjectId,
            marksObtained: entry.marksObtained,
            totalMarks: entry.totalMarks,
          },
        });
      }),
    );

    return NextResponse.json({ count: results.length });
  } catch (error) {
    console.error("POST /api/teacher/exam-marks:", error);
    return NextResponse.json(
      { error: "Failed to save marks" },
      { status: 500 },
    );
  }
}

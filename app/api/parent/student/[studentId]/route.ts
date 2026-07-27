import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSupabaseAdmin } from "@/lib/supabaseClient";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  try {
    const { studentId } = await params;

    const authHeader = request.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.slice(7);
    const supabase = getSupabaseAdmin();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user?.phone) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const student = await prisma.student.findFirst({
      where: {
        id: studentId,
        deletedAt: null,
        guardianPhoneNumber: user.phone,
      },
      select: {
        id: true,
        studentIdNumber: true,
        fullName: true,
        class: { select: { name: true } },
        section: { select: { name: true } },
      },
    });

    if (!student) {
      return NextResponse.json(
        { error: "Student not found or not linked to this phone number" },
        { status: 404 },
      );
    }

    const examMarks = await prisma.examMark.findMany({
      where: { studentId: student.id },
      include: { subject: true, exam: true },
      orderBy: { exam: { date: "desc" } },
    });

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

    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);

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
    console.error("GET /api/parent/student/[studentId]:", error);
    return NextResponse.json(
      { error: "Failed to fetch results" },
      { status: 500 },
    );
  }
}

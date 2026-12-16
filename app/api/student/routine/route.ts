import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireActiveStudentSession } from "@/lib/tenant";

export async function GET() {
  const auth = await requireActiveStudentSession(await getSession());
  if (!auth.ok) return auth.response;

  try {
    const student = await prisma.student.findFirst({
      where: { id: auth.session.userId, schoolId: auth.schoolId, deletedAt: null },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const routines = await prisma.classRoutine.findMany({
      where: {
        schoolId: auth.schoolId,
        classId: student.classId,
        sectionId: student.sectionId,
      },
      include: {
        subject: true,
        teacher: { select: { fullName: true, googleEmail: true } },
      },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });

    const days = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];

    const grouped = days.map((name, index) => ({
      day: name,
      dayOfWeek: index,
      periods: routines
        .filter((r) => r.dayOfWeek === index)
        .map((r) => ({
          id: r.id,
          startTime: r.startTime,
          endTime: r.endTime,
          subject: r.subject.name,
          teacher: r.teacher.fullName || r.teacher.googleEmail || "—",
        })),
    }));

    return NextResponse.json(grouped);
  } catch (error) {
    console.error("GET /api/student/routine:", error);
    return NextResponse.json(
      { error: "Failed to fetch routine" },
      { status: 500 },
    );
  }
}

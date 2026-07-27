import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const student = await prisma.student.findFirst({
      where: { id: session.userId, deletedAt: null },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const routines = await prisma.classRoutine.findMany({
      where: { classId: student.classId, sectionId: student.sectionId },
      include: { subject: true, teacher: { select: { googleEmail: true } } },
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
          teacher: r.teacher.googleEmail ?? "—",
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

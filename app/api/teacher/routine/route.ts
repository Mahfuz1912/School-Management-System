import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireActiveStaffSession } from "@/lib/tenant";

export async function GET() {
  const auth = await requireActiveStaffSession(await getSession(), ["TEACHER"]);
  if (!auth.ok) return auth.response;

  try {
    const routines = await prisma.classRoutine.findMany({
      where: { teacherId: auth.session.userId, schoolId: auth.schoolId },
      include: { class: true, section: true, subject: true },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });

    // Group by day of week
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
          class: r.class.name,
          section: r.section.name,
        })),
    }));

    return NextResponse.json(grouped);
  } catch (error) {
    console.error("GET /api/teacher/routine:", error);
    return NextResponse.json(
      { error: "Failed to fetch routine" },
      { status: 500 },
    );
  }
}

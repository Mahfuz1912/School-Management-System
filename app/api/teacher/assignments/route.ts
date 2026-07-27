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
      include: { subject: true, class: true, section: true },
      orderBy: [{ class: { name: "asc" } }, { section: { name: "asc" } }],
    });

    return NextResponse.json(assignments);
  } catch (error) {
    console.error("GET /api/teacher/assignments:", error);
    return NextResponse.json(
      { error: "Failed to fetch assignments" },
      { status: 500 },
    );
  }
}

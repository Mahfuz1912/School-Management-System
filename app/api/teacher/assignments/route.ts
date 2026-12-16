import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireActiveStaffSession } from "@/lib/tenant";

export async function GET() {
  const auth = await requireActiveStaffSession(await getSession(), ["TEACHER"]);
  if (!auth.ok) return auth.response;

  try {
    const assignments = await prisma.teacherSubjectClass.findMany({
      where: {
        teacherId: auth.session.userId,
        schoolId: auth.schoolId,
        class: { deletedAt: null },
        section: { deletedAt: null },
      },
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

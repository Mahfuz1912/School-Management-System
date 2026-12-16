import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "HEADTEACHER" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const applications = await prisma.leaveApplication.findMany({
      where: { schoolId, teacher: { deletedAt: null } },
      include: {
        teacher: {
          select: { id: true, fullName: true, googleEmail: true, role: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Calculate leave days taken this academic year per teacher
    // Academic year: April 1 → March 31 (UTC)
    const now = new Date();
    const startYear =
      now.getUTCMonth() >= 3
        ? now.getUTCFullYear()
        : now.getUTCFullYear() - 1;
    const yearStart = new Date(Date.UTC(startYear, 3, 1));
    const yearEnd = new Date(Date.UTC(startYear + 1, 2, 31));

    const approvedLeaves = await prisma.leaveApplication.findMany({
      where: {
        schoolId,
        status: "APPROVED",
        startDate: { gte: yearStart },
        endDate: { lte: yearEnd },
      },
      select: {
        teacherId: true,
        startDate: true,
        endDate: true,
      },
    });

    // Calculate days for each approved leave (inclusive of both dates)
    const teacherLeaveDays = new Map<string, number>();
    for (const leave of approvedLeaves) {
      const start = new Date(leave.startDate);
      const end = new Date(leave.endDate);
      const diffMs = end.getTime() - start.getTime();
      const days = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
      const current = teacherLeaveDays.get(leave.teacherId) ?? 0;
      teacherLeaveDays.set(leave.teacherId, current + Math.max(1, days));
    }

    return NextResponse.json({
      applications,
      teacherLeaveDays: Object.fromEntries(teacherLeaveDays),
    });
  } catch (error) {
    console.error("GET /api/headteacher/leave:", error);
    return NextResponse.json(
      { error: "Failed to fetch leave applications" },
      { status: 500 },
    );
  }
}

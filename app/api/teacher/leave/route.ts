import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const applications = await prisma.leaveApplication.findMany({
      where: { teacherId: session.userId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(applications);
  } catch (error) {
    console.error("GET /api/teacher/leave:", error);
    return NextResponse.json(
      { error: "Failed to fetch leave applications" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { startDate, endDate, reason } = body as {
      startDate: string;
      endDate: string;
      reason: string;
    };

    if (!startDate || !endDate || !reason) {
      return NextResponse.json(
        { error: "startDate, endDate, and reason are required" },
        { status: 400 },
      );
    }

    if (new Date(endDate) < new Date(startDate)) {
      return NextResponse.json(
        { error: "endDate must be after startDate" },
        { status: 400 },
      );
    }

    const application = await prisma.leaveApplication.create({
      data: {
        teacherId: session.userId,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        reason: reason.trim(),
      },
    });

    return NextResponse.json(application, { status: 201 });
  } catch (error) {
    console.error("POST /api/teacher/leave:", error);
    return NextResponse.json(
      { error: "Failed to submit leave application" },
      { status: 500 },
    );
  }
}

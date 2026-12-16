import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireActiveStaffSession } from "@/lib/tenant";
import { z } from "zod";

const leaveSchema = z.object({
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
  reason: z.string().trim().min(3, "Reason must be at least 3 characters"),
});

export async function GET() {
  const auth = await requireActiveStaffSession(await getSession(), ["TEACHER"]);
  if (!auth.ok) return auth.response;

  try {
    const applications = await prisma.leaveApplication.findMany({
      where: { teacherId: auth.session.userId, schoolId: auth.schoolId },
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
  const auth = await requireActiveStaffSession(await getSession(), ["TEACHER"]);
  if (!auth.ok) return auth.response;
  const schoolId = auth.schoolId;

  try {
    const parsed = leaveSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 },
      );
    }

    const { startDate, endDate, reason } = parsed.data;

    if (new Date(endDate) < new Date(startDate)) {
      return NextResponse.json(
        { error: "endDate must be after startDate" },
        { status: 400 },
      );
    }

    const application = await prisma.leaveApplication.create({
      data: {
        schoolId,
        teacherId: auth.session.userId,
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

export async function DELETE(request: NextRequest) {
  const auth = await requireActiveStaffSession(await getSession(), ["TEACHER"]);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { error: "Application ID is required" },
        { status: 400 },
      );
    }

    const existing = await prisma.leaveApplication.findFirst({
      where: { id, teacherId: auth.session.userId, schoolId: auth.schoolId },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Leave application not found" },
        { status: 404 },
      );
    }
    if (existing.status !== "PENDING") {
      return NextResponse.json(
        { error: "Only pending applications can be cancelled" },
        { status: 400 },
      );
    }

    await prisma.leaveApplication.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/teacher/leave:", error);
    return NextResponse.json(
      { error: "Failed to cancel leave application" },
      { status: 500 },
    );
  }
}

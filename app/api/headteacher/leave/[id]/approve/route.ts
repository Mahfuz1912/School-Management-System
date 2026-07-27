import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "HEADTEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const { status } = body as { status: "APPROVED" | "REJECTED" };

    if (status !== "APPROVED" && status !== "REJECTED") {
      return NextResponse.json(
        { error: "Status must be APPROVED or REJECTED" },
        { status: 400 },
      );
    }

    const application = await prisma.leaveApplication.findUnique({
      where: { id },
    });

    if (!application) {
      return NextResponse.json(
        { error: "Leave application not found" },
        { status: 404 },
      );
    }

    if (application.status !== "PENDING") {
      return NextResponse.json(
        { error: "Only pending applications can be reviewed" },
        { status: 400 },
      );
    }

    const updated = await prisma.leaveApplication.update({
      where: { id },
      data: {
        status,
        reviewedByUserId: session.userId,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("POST /api/headteacher/leave/[id]/approve:", error);
    return NextResponse.json(
      { error: "Failed to update leave application" },
      { status: 500 },
    );
  }
}

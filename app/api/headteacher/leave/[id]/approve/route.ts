import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { z } from "zod";

const approveSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "HEADTEACHER" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const parsed = approveSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Status must be APPROVED or REJECTED" },
        { status: 400 },
      );
    }
    const { status } = parsed.data;

    const application = await prisma.leaveApplication.findFirst({
      where: { id, schoolId: session.schoolId },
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

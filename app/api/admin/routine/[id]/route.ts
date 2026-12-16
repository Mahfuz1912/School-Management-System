import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const result = await prisma.classRoutine.deleteMany({
      where: { id, schoolId: session.schoolId },
    });
    if (result.count === 0) {
      return NextResponse.json(
        { error: "Routine entry not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/routine/[id]:", error);
    return NextResponse.json(
      { error: "Failed to delete routine entry" },
      { status: 500 },
    );
  }
}

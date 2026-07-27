import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const existing = await prisma.classRoutine.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Routine entry not found" }, { status: 404 });
    }

    await prisma.classRoutine.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/routine/[id]:", error);
    return NextResponse.json({ error: "Failed to delete routine entry" }, { status: 500 });
  }
}

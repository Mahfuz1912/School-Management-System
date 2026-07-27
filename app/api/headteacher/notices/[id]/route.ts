import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

const AUTHORIZED_ROLES = ["ADMIN", "HEADTEACHER"] as const;

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || !AUTHORIZED_ROLES.includes(session.role as (typeof AUTHORIZED_ROLES)[number])) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const existing = await prisma.notice.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Notice not found" }, { status: 404 });
    }

    await prisma.notice.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/headteacher/notices/[id]:", error);
    return NextResponse.json({ error: "Failed to delete notice" }, { status: 500 });
  }
}

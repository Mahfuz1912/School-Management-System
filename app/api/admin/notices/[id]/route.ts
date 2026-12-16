import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

const AUTHORIZED_ROLES = ["ADMIN", "HEADTEACHER"] as const;

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (
    !session ||
    !session.schoolId ||
    !AUTHORIZED_ROLES.includes(session.role as (typeof AUTHORIZED_ROLES)[number])
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const result = await prisma.notice.deleteMany({
      where: { id, schoolId: session.schoolId },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: "Notice not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/notices/[id]:", error);
    return NextResponse.json(
      { error: "Failed to delete notice" },
      { status: 500 },
    );
  }
}

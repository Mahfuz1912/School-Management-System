import { NextRequest, NextResponse } from "next/server";
import { hardDeleteStudentsByIds, prisma } from "@/lib/db";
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

    const student = await prisma.student.findFirst({
      where: { id, schoolId: session.schoolId, deletedAt: null },
      select: { id: true },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    await hardDeleteStudentsByIds([id]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/students/old/[id]:", error);
    return NextResponse.json(
      { error: "Failed to delete student" },
      { status: 500 },
    );
  }
}

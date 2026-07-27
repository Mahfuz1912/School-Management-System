import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

// ──────────────────────────────────────────────────────────────
// DELETE /api/admin/teachers/all
//
// Permanently deletes ALL non-admin staff (Headteacher + Teacher).
// Hard-deletes from the database — cannot be undone.
// ──────────────────────────────────────────────────────────────

export async function DELETE() {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Delete related records first, then the users
    const result = await prisma.$transaction(async (tx) => {
      // Find all non-admin user IDs
      const users = await tx.user.findMany({
        where: { role: { in: ["HEADTEACHER", "TEACHER"] } },
        select: { id: true },
      });
      const ids = users.map((u) => u.id);
      if (ids.length === 0) return { count: 0 };

      // Delete all dependent records in correct order
      await tx.teacherAttendance.deleteMany({ where: { teacherId: { in: ids } } });
      await tx.attendanceLog.deleteMany({ where: { changedByTeacherId: { in: ids } } });
      await tx.examMarkLog.deleteMany({ where: { changedByTeacherId: { in: ids } } });
      await tx.attendance.deleteMany({ where: { markedByTeacherId: { in: ids } } });
      await tx.leaveApplication.deleteMany({ where: { OR: [{ teacherId: { in: ids } }, { reviewedByUserId: { in: ids } }] } });
      await tx.classRoutine.deleteMany({ where: { teacherId: { in: ids } } });
      await tx.notice.deleteMany({ where: { postedByUserId: { in: ids } } });
      await tx.teacherSubjectClass.deleteMany({ where: { teacherId: { in: ids } } });

      // Hard-delete the users
      const deleted = await tx.user.deleteMany({
        where: { role: { in: ["HEADTEACHER", "TEACHER"] } },
      });

      return { count: deleted.count };
    });

    return NextResponse.json({
      success: true,
      deleted: result.count,
    });
  } catch (error) {
    console.error("DELETE /api/admin/teachers/all:", error);
    return NextResponse.json(
      { error: "Failed to delete staff" },
      { status: 500 },
    );
  }
}

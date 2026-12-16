import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function DELETE() {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const users = await tx.user.findMany({
        where: { schoolId, role: { in: ["HEADTEACHER", "TEACHER"] } },
        select: { id: true },
      });
      const ids = users.map((u) => u.id);
      if (ids.length === 0) return { count: 0 };

      await tx.teacherAttendance.deleteMany({
        where: { schoolId, teacherId: { in: ids } },
      });
      await tx.attendanceLog.deleteMany({
        where: { schoolId, changedByTeacherId: { in: ids } },
      });
      await tx.examMarkLog.deleteMany({
        where: { schoolId, changedByTeacherId: { in: ids } },
      });
      await tx.attendance.deleteMany({
        where: { schoolId, markedByTeacherId: { in: ids } },
      });
      await tx.leaveApplication.deleteMany({
        where: {
          schoolId,
          OR: [{ teacherId: { in: ids } }, { reviewedByUserId: { in: ids } }],
        },
      });
      await tx.classRoutine.deleteMany({
        where: { schoolId, teacherId: { in: ids } },
      });
      await tx.notice.deleteMany({
        where: { schoolId, postedByUserId: { in: ids } },
      });
      await tx.teacherSubjectClass.deleteMany({
        where: { schoolId, teacherId: { in: ids } },
      });

      const deleted = await tx.user.deleteMany({
        where: { schoolId, role: { in: ["HEADTEACHER", "TEACHER"] } },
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

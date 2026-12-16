import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/**
 * Permanently deletes students and all dependent attendance/exam logs & records
 * inside a single transaction so foreign key constraints never fail.
 */
export async function hardDeleteStudentsByIds(studentIds: string[]) {
  if (studentIds.length === 0) return 0;

  return prisma.$transaction(async (tx) => {
    const attendances = await tx.attendance.findMany({
      where: { studentId: { in: studentIds } },
      select: { id: true },
    });
    const attendanceIds = attendances.map((a) => a.id);
    if (attendanceIds.length > 0) {
      await tx.attendanceLog.deleteMany({
        where: { attendanceId: { in: attendanceIds } },
      });
      await tx.attendance.deleteMany({
        where: { id: { in: attendanceIds } },
      });
    }

    const examMarks = await tx.examMark.findMany({
      where: { studentId: { in: studentIds } },
      select: { id: true },
    });
    const examMarkIds = examMarks.map((m) => m.id);
    if (examMarkIds.length > 0) {
      await tx.examMarkLog.deleteMany({
        where: { examMarkId: { in: examMarkIds } },
      });
      await tx.examMark.deleteMany({
        where: { id: { in: examMarkIds } },
      });
    }

    await tx.feeInvoice.deleteMany({
      where: { studentId: { in: studentIds } },
    });

    const deleted = await tx.student.deleteMany({
      where: { id: { in: studentIds } },
    });
    return deleted.count;
  });
}

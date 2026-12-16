import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireActiveStudentSession } from "@/lib/tenant";

export async function GET() {
  const auth = await requireActiveStudentSession(await getSession());
  if (!auth.ok) return auth.response;

  try {
    const student = await prisma.student.findFirst({
      where: { id: auth.session.userId, schoolId: auth.schoolId, deletedAt: null },
      include: {
        school: { select: { name: true, eiin: true, address: true } },
        class: { select: { name: true } },
        section: { select: { name: true } },
        feeInvoices: {
          orderBy: [{ status: "asc" }, { dueDate: "desc" }],
        },
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const school = student.school;

    const totalPaid = student.feeInvoices
      .filter((f) => f.status === "PAID")
      .reduce((s, f) => s + f.amount, 0);
    const totalPending = student.feeInvoices
      .filter((f) => f.status === "PENDING")
      .reduce((s, f) => s + f.amount, 0);

    return NextResponse.json({
      student: {
        fullName: student.fullName,
        studentIdNumber: student.studentIdNumber,
        className: student.class.name,
        sectionName: student.section.name,
      },
      school,
      summary: { totalPaid, totalPending },
      invoices: student.feeInvoices,
    });
  } catch (error) {
    console.error("GET /api/student/fees:", error);
    return NextResponse.json(
      { error: "Failed to fetch fee invoices" },
      { status: 500 },
    );
  }
}

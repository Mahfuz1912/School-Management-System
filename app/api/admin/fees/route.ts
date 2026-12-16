import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { z } from "zod";

const createFeeSchema = z.object({
  title: z.string().trim().min(1, "Fee title is required").max(150),
  amount: z.number().positive("Amount must be greater than 0"),
  dueDate: z.string().min(1, "Due date is required"),
  mode: z.enum(["SINGLE", "CLASS"]),
  studentId: z.string().optional(),
  classId: z.string().optional(),
  sectionId: z.string().optional(),
  remarks: z.string().trim().optional(),
});

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const statusFilter: "PENDING" | "PAID" | undefined =
      statusParam === "PENDING" || statusParam === "PAID"
        ? statusParam
        : undefined;
    const classId = searchParams.get("classId") ?? undefined;
    const search = searchParams.get("search")?.trim() ?? undefined;
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)),
    );

    const where = {
      schoolId,
      ...(statusFilter ? { status: statusFilter } : {}),
      student: {
        deletedAt: null,
        ...(classId && { classId }),
        ...(search && {
          OR: [
            { fullName: { contains: search, mode: "insensitive" as const } },
            {
              studentIdNumber: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          ],
        }),
      },
    };

    const [
      invoices,
      total,
      paidAggregate,
      pendingAggregate,
      classes,
      sections,
      school,
    ] = await Promise.all([
      prisma.feeInvoice.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [
          { status: "asc" },
          { dueDate: "desc" },
          { createdAt: "desc" },
        ],
        include: {
          student: {
            select: {
              id: true,
              studentIdNumber: true,
              fullName: true,
              class: { select: { name: true } },
              section: { select: { name: true } },
            },
          },
          collectedByUser: { select: { fullName: true, googleEmail: true } },
        },
      }),
      prisma.feeInvoice.count({ where }),
      prisma.feeInvoice.aggregate({
        where: { schoolId, status: "PAID", student: { deletedAt: null } },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.feeInvoice.aggregate({
        where: { schoolId, status: "PENDING", student: { deletedAt: null } },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.class.findMany({
        where: { schoolId, deletedAt: null },
        orderBy: { name: "asc" },
      }),
      prisma.section.findMany({
        where: { schoolId, deletedAt: null },
        orderBy: { name: "asc" },
      }),
      prisma.school.findUnique({
        where: { id: schoolId },
        select: { name: true, eiin: true, address: true },
      }),
    ]);

    return NextResponse.json({
      data: invoices,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      summary: {
        totalCollected: paidAggregate._sum.amount ?? 0,
        paidCount: paidAggregate._count.id,
        totalPending: pendingAggregate._sum.amount ?? 0,
        pendingCount: pendingAggregate._count.id,
      },
      classes,
      sections,
      school,
    });
  } catch (error) {
    console.error("GET /api/admin/fees:", error);
    return NextResponse.json(
      { error: "Failed to fetch fee invoices" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const parsed = createFeeSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 },
      );
    }

    const { title, amount, dueDate, mode, studentId, classId, sectionId, remarks } =
      parsed.data;

    const due = new Date(`${dueDate}T00:00:00.000Z`);
    if (Number.isNaN(due.getTime())) {
      return NextResponse.json({ error: "Invalid due date" }, { status: 400 });
    }

    if (mode === "SINGLE") {
      if (!studentId) {
        return NextResponse.json(
          { error: "Student is required" },
          { status: 400 },
        );
      }

      const student = await prisma.student.findFirst({
        where: {
          schoolId,
          OR: [{ id: studentId }, { studentIdNumber: studentId }],
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!student) {
        return NextResponse.json(
          { error: "Student not found" },
          { status: 404 },
        );
      }

      const created = await prisma.feeInvoice.create({
        data: {
          schoolId,
          studentId: student.id,
          title,
          amount,
          dueDate: due,
          remarks: remarks || null,
        },
      });
      return NextResponse.json({ count: 1, invoice: created }, { status: 201 });
    }

    if (!classId) {
      return NextResponse.json(
        { error: "Class is required for bulk fee generation" },
        { status: 400 },
      );
    }

    const targetStudents = await prisma.student.findMany({
      where: {
        schoolId,
        classId,
        ...(sectionId && { sectionId }),
        deletedAt: null,
      },
      select: { id: true },
    });

    if (targetStudents.length === 0) {
      return NextResponse.json(
        { error: "No active students found in selected class/section" },
        { status: 404 },
      );
    }

    const result = await prisma.feeInvoice.createMany({
      data: targetStudents.map((s) => ({
        schoolId,
        studentId: s.id,
        title,
        amount,
        dueDate: due,
        remarks: remarks || null,
      })),
    });

    return NextResponse.json({ count: result.count }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/fees:", error);
    return NextResponse.json(
      { error: "Failed to create fee invoice(s)" },
      { status: 500 },
    );
  }
}

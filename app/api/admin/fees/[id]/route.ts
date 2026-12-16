import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { z } from "zod";
import { randomBytes } from "crypto";

const updateFeeSchema = z.object({
  status: z.enum(["PAID", "PENDING"]),
  paymentMethod: z.string().trim().optional(),
  remarks: z.string().trim().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const { id } = await params;
    const parsed = updateFeeSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 },
      );
    }

    const existing = await prisma.feeInvoice.findFirst({
      where: { id, schoolId },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Fee invoice not found" },
        { status: 404 },
      );
    }

    const { status, paymentMethod, remarks } = parsed.data;
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomPart = randomBytes(3).toString("hex").toUpperCase();

    const updated = await prisma.feeInvoice.update({
      where: { id },
      data:
        status === "PAID"
          ? {
              status: "PAID",
              paidAt: existing.paidAt ?? new Date(),
              receiptNo: existing.receiptNo ?? `REC-${datePart}-${randomPart}`,
              paymentMethod: paymentMethod || "Cash",
              collectedByUserId: session.userId,
              remarks: remarks !== undefined ? remarks || null : existing.remarks,
            }
          : {
              status: "PENDING",
              paidAt: null,
              receiptNo: null,
              paymentMethod: null,
              collectedByUserId: null,
              remarks: remarks !== undefined ? remarks || null : existing.remarks,
            },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/admin/fees/[id]:", error);
    return NextResponse.json(
      { error: "Failed to update fee invoice" },
      { status: 500 },
    );
  }
}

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
    const result = await prisma.feeInvoice.deleteMany({
      where: { id, schoolId: session.schoolId },
    });
    if (result.count === 0) {
      return NextResponse.json(
        { error: "Fee invoice not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/fees/[id]:", error);
    return NextResponse.json(
      { error: "Failed to delete fee invoice" },
      { status: 500 },
    );
  }
}

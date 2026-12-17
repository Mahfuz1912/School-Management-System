import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

const updateSchema = z.object({
  tier: z.enum(["TRIAL", "BASIC", "PRO", "ENTERPRISE"]).optional(),
  name: z.string().trim().min(2).max(80).optional(),
  tagline: z.string().trim().min(2).max(200).optional(),
  monthlyPrice: z.coerce.number().int().min(0).max(10000000).optional(),
  yearlyPrice: z.coerce.number().int().min(0).max(100000000).optional(),
  maxStudents: z.coerce.number().int().min(1).max(100000).optional(),
  maxTeachers: z.coerce.number().int().min(1).max(10000).optional(),
  badge: z.string().trim().min(1).max(40).optional(),
  popular: z.boolean().optional(),
  features: z.array(z.string().trim().min(1)).optional(),
  sortOrder: z.coerce.number().int().min(0).max(1000).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid package input" },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      if (d.popular) {
        await tx.saasPackage.updateMany({
          where: { id: { not: id }, popular: true },
          data: { popular: false },
        });
      }
      return tx.saasPackage.update({
        where: { id },
        data: d,
      });
    });

    revalidatePath("/");
    revalidatePath("/pricing");
    return NextResponse.json({ package: updated });
  } catch (error) {
    console.error("PATCH /api/super-admin/packages/[id]:", error);
    return NextResponse.json(
      { error: "Failed to update package" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    await prisma.saasPackage.delete({ where: { id } });
    revalidatePath("/");
    revalidatePath("/pricing");
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/super-admin/packages/[id]:", error);
    return NextResponse.json(
      { error: "Failed to delete package" },
      { status: 500 },
    );
  }
}

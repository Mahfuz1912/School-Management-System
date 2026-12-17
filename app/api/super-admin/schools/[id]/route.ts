import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getPackageByTier, getPackagePrice } from "@/lib/plans";
import { computePackageExpiry } from "@/lib/tenant-utils";
import { sendTransactionalEmail } from "@/lib/mailer";
import { revalidatePath } from "next/cache";

const updateSchoolSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]).optional(),
  purchaseId: z.string().min(1).optional(),
  status: z
    .enum(["PENDING", "TRIAL", "ACTIVE", "SUSPENDED", "REJECTED"])
    .optional(),
  planTier: z.enum(["TRIAL", "BASIC", "PRO", "ENTERPRISE"]).optional(),
  maxStudents: z.coerce.number().int().min(1).max(100000).optional(),
  maxTeachers: z.coerce.number().int().min(1).max(10000).optional(),
  trialEndsAt: z.string().nullable().optional(),
  isPublicListed: z.boolean().optional(),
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
    const parsed = updateSchoolSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const existing = await prisma.school.findUnique({
      where: { id },
      include: {
        users: {
          where: { role: "ADMIN", deletedAt: null },
          select: { googleEmail: true, fullName: true },
          take: 1,
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "School not found" }, { status: 404 });
    }

    if (d.purchaseId && (d.action === "APPROVE" || d.action === "REJECT")) {
      const purchase = await prisma.schoolPurchase.findFirst({
        where: { id: d.purchaseId, schoolId: id },
      });
      if (!purchase) {
        return NextResponse.json(
          { error: "Purchase order not found" },
          { status: 404 },
        );
      }

      if (d.action === "REJECT") {
        await prisma.schoolPurchase.update({
          where: { id: purchase.id },
          data: { status: "REJECTED" },
        });
        return NextResponse.json({ success: true, status: "REJECTED" });
      }

      const pkg = getPackageByTier(d.planTier ?? purchase.planTier);
      const cycle = purchase.billingCycle === "YEARLY" ? "YEARLY" : "MONTHLY";
      const price = purchase.amount || getPackagePrice(pkg.tier, cycle);
      const nextStatus = pkg.tier === "TRIAL" ? "TRIAL" : "ACTIVE";
      const trialEndsAt = computePackageExpiry(pkg.tier, cycle);

      const updated = await prisma.$transaction(async (tx) => {
        await tx.schoolPurchase.update({
          where: { id: purchase.id },
          data: {
            status: "APPROVED",
            planTier: pkg.tier,
            amount: price,
            approvedAt: new Date(),
          },
        });
        return tx.school.update({
          where: { id },
          data: {
            status: nextStatus,
            planTier: pkg.tier,
            requestedPlan: pkg.tier,
            billingCycle: cycle,
            maxStudents: d.maxStudents ?? (existing.maxStudents || pkg.maxStudents),
            maxTeachers: d.maxTeachers ?? (existing.maxTeachers || pkg.maxTeachers),
            monthlyPrice: price,
            approvedAt: new Date(),
            trialEndsAt,
          },
        });
      });
      revalidatePath("/" + existing.slug);
      return NextResponse.json(updated);
    }

    if (d.action === "APPROVE") {
      const targetTier = d.planTier ?? existing.requestedPlan ?? existing.planTier;
      const pkg = getPackageByTier(targetTier);
      const cycle =
        existing.billingCycle === "YEARLY" ? "YEARLY" : "MONTHLY";
      const price = existing.monthlyPrice || getPackagePrice(pkg.tier, cycle);
      const nextStatus = pkg.tier === "TRIAL" ? "TRIAL" : "ACTIVE";
      const trialEndsAt = computePackageExpiry(pkg.tier, cycle);

      const updated = await prisma.$transaction(async (tx) => {
        await tx.schoolPurchase.updateMany({
          where: { schoolId: id, status: "PENDING" },
          data: {
            status: "APPROVED",
            planTier: pkg.tier,
            amount: price,
            approvedAt: new Date(),
          },
        });

        return tx.school.update({
          where: { id },
          data: {
            status: nextStatus,
            planTier: pkg.tier,
            maxStudents: d.maxStudents ?? (existing.maxStudents || pkg.maxStudents),
            maxTeachers: d.maxTeachers ?? (existing.maxTeachers || pkg.maxTeachers),
            monthlyPrice: price,
            approvedAt: new Date(),
            trialEndsAt,
          },
        });
      });

      const recipient = existing.users[0]?.googleEmail ?? existing.email;
      if (recipient) {
        void sendTransactionalEmail({
          to: recipient,
          subject: `Approved! ${existing.name} is now live`,
          html: `
            <h2>School Approved!</h2>
            <p>Your school portal for <strong>${existing.name}</strong> has been approved by Super Admin under the <strong>${pkg.name}</strong> package.</p>
            <p><strong>Public Portal:</strong> /${existing.slug}</p>
            <p>You can now open your school dashboard from your Buyer Account at <strong>/account</strong>.</p>
          `,
        });
      }

      revalidatePath("/" + existing.slug);
      return NextResponse.json(updated);
    }

    if (d.action === "REJECT") {
      const updated = await prisma.$transaction(async (tx) => {
        await tx.schoolPurchase.updateMany({
          where: { schoolId: id, status: "PENDING" },
          data: { status: "REJECTED" },
        });
        return tx.school.update({
          where: { id },
          data: { status: "REJECTED" },
        });
      });
      revalidatePath("/" + existing.slug);
      return NextResponse.json(updated);
    }

    const manualTierPkg =
      d.planTier !== undefined ? getPackageByTier(d.planTier) : null;

    const updated = await prisma.school.update({
      where: { id },
      data: {
        ...(d.status !== undefined ? { status: d.status } : {}),
        ...(d.planTier !== undefined ? { planTier: d.planTier } : {}),
        ...(d.maxStudents !== undefined
          ? { maxStudents: d.maxStudents }
          : manualTierPkg
            ? { maxStudents: manualTierPkg.maxStudents }
            : {}),
        ...(d.maxTeachers !== undefined
          ? { maxTeachers: d.maxTeachers }
          : manualTierPkg
            ? { maxTeachers: manualTierPkg.maxTeachers }
            : {}),
        ...(manualTierPkg
          ? {
              monthlyPrice: getPackagePrice(
                manualTierPkg.tier,
                existing.billingCycle === "YEARLY" ? "YEARLY" : "MONTHLY",
              ),
            }
          : {}),
        ...(d.isPublicListed !== undefined
          ? { isPublicListed: d.isPublicListed }
          : {}),
        ...(d.trialEndsAt !== undefined
          ? { trialEndsAt: d.trialEndsAt ? new Date(d.trialEndsAt) : null }
          : {}),
      },
    });
      revalidatePath("/" + existing.slug);

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/super-admin/schools/[id]:", error);
    return NextResponse.json(
      { error: "Failed to update school" },
      { status: 500 },
    );
  }
}

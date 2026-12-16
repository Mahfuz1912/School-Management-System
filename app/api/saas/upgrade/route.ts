import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getPackageByTier, getPackagePrice } from "@/lib/plans";
import { checkRateLimitDistributed, getClientIp } from "@/lib/utils";
import { sendTransactionalEmail } from "@/lib/mailer";

const upgradeSchema = z.object({
  schoolId: z.string().min(1, "School is required"),
  planTier: z.enum(["TRIAL", "BASIC", "PRO", "ENTERPRISE"]),
  billingCycle: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
  purchaseType: z.enum(["UPGRADE", "RENEWAL"]).default("UPGRADE"),
  paymentNote: z.string().trim().max(300).optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.authType !== "staff" || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ip = getClientIp(request);
    if (!(await checkRateLimitDistributed(`saas-upgrade:${ip}`, 15, 15 * 60 * 1000))) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a few minutes." },
        { status: 429 },
      );
    }

    const parsed = upgradeSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const user = await prisma.user.findFirst({
      where: { id: session.userId, deletedAt: null },
      select: { id: true, schoolId: true, googleEmail: true, fullName: true },
    });
    if (!user) {
      return NextResponse.json({ error: "Account not found" }, { status: 401 });
    }

    const d = parsed.data;
    const school = await prisma.school.findFirst({
      where: {
        id: d.schoolId,
        OR: [
          { ownerUserId: user.id },
          ...(user.schoolId ? [{ id: user.schoolId }] : []),
        ],
      },
      select: { id: true, name: true, slug: true },
    });

    if (!school) {
      return NextResponse.json({ error: "School not found" }, { status: 404 });
    }

    const pkg = getPackageByTier(d.planTier);
    const amount = getPackagePrice(d.planTier, d.billingCycle);

    const purchase = await prisma.$transaction(async (tx) => {
      const created = await tx.schoolPurchase.create({
        data: {
          buyerUserId: user.id,
          schoolId: school.id,
          planTier: pkg.tier,
          billingCycle: d.billingCycle,
          amount,
          paymentNote: d.paymentNote || null,
          purchaseType: d.purchaseType,
          status: "PENDING",
        },
      });

      await tx.school.update({
        where: { id: school.id },
        data: {
          requestedPlan: pkg.tier,
          billingCycle: d.billingCycle,
          paymentNote: d.paymentNote || null,
        },
      });

      return created;
    });

    if (user.googleEmail) {
      void sendTransactionalEmail({
        to: user.googleEmail,
        subject: `Package ${d.purchaseType} Request — ${school.name}`,
        html: `
          <h2>Package ${d.purchaseType === "RENEWAL" ? "Renewal" : "Upgrade"} Submitted</h2>
          <p>We received your request for <strong>${school.name}</strong>: <strong>${pkg.name}</strong> (${d.billingCycle} — ৳${amount.toLocaleString()}).</p>
          <p>Once approved by Super Admin, your school limits and billing record will be updated automatically.</p>
        `,
      });
    }

    return NextResponse.json({ success: true, purchase }, { status: 201 });
  } catch (error) {
    console.error("POST /api/saas/upgrade:", error);
    return NextResponse.json(
      { error: "Failed to submit package request" },
      { status: 500 },
    );
  }
}

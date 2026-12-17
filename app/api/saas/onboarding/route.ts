import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSessionCookie, getSession, type SessionPayload } from "@/lib/auth";
import { isReservedSlug, sanitizeSlug } from "@/lib/tenant";
import {
  calculateCustomPackagePrice,
  getPackageByTier,
  getPackagePrice,
} from "@/lib/plans";
import { getCustomPricingConfig } from "@/lib/saas-packages";
import { checkRateLimitDistributed } from "@/lib/utils";
import { sendTransactionalEmail } from "@/lib/mailer";

const onboardingSchema = z.object({
  schoolName: z.string().trim().min(2, "School name is required").max(120),
  eiin: z.string().trim().min(2, "EIIN / School Code is required").max(40),
  slug: z.string().trim().min(3, "URL slug must be at least 3 characters").max(48),
  address: z.string().trim().min(2, "Address is required").max(250),
  phone: z.string().trim().max(30).optional().nullable(),
  principalName: z.string().trim().max(100).optional().nullable(),
  planTier: z.enum(["TRIAL", "BASIC", "PRO", "ENTERPRISE"]),
  billingCycle: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
  packageId: z.string().trim().min(1).optional().nullable(),
  customStudents: z.coerce.number().int().min(50).max(100000).optional().nullable(),
  customTeachers: z.coerce.number().int().min(5).max(10000).optional().nullable(),
  paymentNote: z.string().trim().max(300).optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    // 1. Mandatory authenticated buyer check
    const session = await getSession();
    if (!session || session.authType !== "staff" || session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Please log in or create an account before selecting a package." },
        { status: 401 },
      );
    }

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    if (!(await checkRateLimitDistributed(`onboarding:${ip}`, 10, 15 * 60 * 1000))) {
      return NextResponse.json(
        { error: "Too many submission attempts. Please try again shortly." },
        { status: 429 },
      );
    }

    const buyer = await prisma.user.findFirst({
      where: { id: session.userId, deletedAt: null },
      select: { id: true, schoolId: true, googleEmail: true, fullName: true },
    });

    if (!buyer) {
      return NextResponse.json({ error: "Account not found" }, { status: 401 });
    }

    const existingOwnedSchool = await prisma.school.findFirst({
      where: {
        OR: [
          { ownerUserId: buyer.id },
          ...(buyer.schoolId ? [{ id: buyer.schoolId }] : []),
        ],
      },
      select: { id: true },
    });
    if (existingOwnedSchool) {
      return NextResponse.json(
        {
          error:
            "One email can only register one school. Please upgrade or renew your existing school from your Buyer Dashboard (/account).",
        },
        { status: 409 },
      );
    }

    const body = await request.json();
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid onboarding input" },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const slug = sanitizeSlug(d.slug);
    if (!slug || slug.length < 3 || isReservedSlug(slug)) {
      return NextResponse.json(
        { error: "Please choose a valid, non-reserved school URL slug" },
        { status: 400 },
      );
    }

    const [dupSlug, dupEiin] = await Promise.all([
      prisma.school.findUnique({ where: { slug }, select: { id: true } }),
      prisma.school.findUnique({ where: { eiin: d.eiin }, select: { id: true } }),
    ]);

    if (dupSlug) {
      return NextResponse.json(
        { error: "This school URL slug is already taken" },
        { status: 409 },
      );
    }
    if (dupEiin) {
      return NextResponse.json(
        { error: "A school with this EIIN / code is already registered" },
        { status: 409 },
      );
    }

    const dbPkg = d.packageId
      ? await prisma.saasPackage
          .findUnique({ where: { id: d.packageId } })
          .catch(() => null)
      : null;
    const pkg = dbPkg ?? getPackageByTier(d.planTier);
    const isCustom = Boolean(d.customStudents && d.customTeachers);
    const resolvedMaxStudents = isCustom
      ? d.customStudents!
      : pkg.maxStudents;
    const resolvedMaxTeachers = isCustom
      ? d.customTeachers!
      : pkg.maxTeachers;
    const customPricing = isCustom
      ? await getCustomPricingConfig()
      : undefined;
    const price = isCustom
      ? calculateCustomPackagePrice(
          d.customStudents!,
          d.customTeachers!,
          d.billingCycle,
          customPricing,
        )
      : dbPkg
        ? d.billingCycle === "YEARLY"
          ? dbPkg.yearlyPrice
          : dbPkg.monthlyPrice
        : getPackagePrice(d.planTier, d.billingCycle);
    const currentYear = new Date().getUTCFullYear();

    const school = await prisma.$transaction(async (tx) => {
      const createdSchool = await tx.school.create({
        data: {
          slug,
          name: d.schoolName,
          eiin: d.eiin,
          address: d.address,
          phone: d.phone ?? null,
          email: buyer.googleEmail ?? null,
          principalName: d.principalName ?? null,
          status: "PENDING",
          planTier: pkg.tier,
          requestedPlan: pkg.tier,
          billingCycle: d.billingCycle,
          monthlyPrice: price,
          paymentNote: d.paymentNote || null,
          maxStudents: resolvedMaxStudents,
          maxTeachers: resolvedMaxTeachers,
          ownerUserId: buyer.id,
        },
      });

      await tx.schoolPurchase.create({
        data: {
          buyerUserId: buyer.id,
          schoolId: createdSchool.id,
          planTier: pkg.tier,
          billingCycle: d.billingCycle,
          amount: price,
          paymentNote: d.paymentNote || null,
          purchaseType: "NEW_SCHOOL",
          status: "PENDING",
        },
      });

      await tx.user.update({
        where: { id: buyer.id },
        data: { schoolId: createdSchool.id },
      });

      await tx.studyYear.create({
        data: {
          schoolId: createdSchool.id,
          name: String(currentYear),
          startDate: new Date(Date.UTC(currentYear, 0, 1)),
          endDate: new Date(Date.UTC(currentYear, 11, 31)),
          isCurrent: true,
        },
      });

      await tx.gradeSystem.create({
        data: {
          schoolId: createdSchool.id,
          type: "GPA",
          rules: {
            create: [
              { letter: "A+", minMarks: 80, maxMarks: 100, gpaPoints: 5.0 },
              { letter: "A", minMarks: 70, maxMarks: 79.99, gpaPoints: 4.0 },
              { letter: "A-", minMarks: 60, maxMarks: 69.99, gpaPoints: 3.5 },
              { letter: "B", minMarks: 50, maxMarks: 59.99, gpaPoints: 3.0 },
              { letter: "C", minMarks: 40, maxMarks: 49.99, gpaPoints: 2.0 },
              { letter: "D", minMarks: 33, maxMarks: 39.99, gpaPoints: 1.0 },
              { letter: "F", minMarks: 0, maxMarks: 32.99, gpaPoints: 0.0 },
            ],
          },
        },
      });

      return createdSchool;
    });

    const updatedSession: SessionPayload = {
      userId: buyer.id,
      role: "ADMIN",
      authType: "staff",
      schoolId: school.id,
      schoolSlug: school.slug,
    };
    await createSessionCookie(updatedSession);

    if (buyer.googleEmail) {
      void sendTransactionalEmail({
        to: buyer.googleEmail,
        subject: `Package Request Received — ${school.name}`,
        html: `
          <h2>Application Submitted!</h2>
          <p>Thank you, ${buyer.fullName || "Administrator"}. We have received your request for <strong>${school.name}</strong>.</p>
          <p><strong>Selected Package:</strong> ${pkg.name} (${d.billingCycle} — ৳${price.toLocaleString()})</p>
          <p><strong>Status:</strong> Pending Super Admin Approval</p>
          <p>You will be able to open your school dashboard once Super Admin approves your request.</p>
        `,
      });
    }

    return NextResponse.json(
      {
        success: true,
        school: {
          id: school.id,
          slug: school.slug,
          name: school.name,
          eiin: school.eiin,
          status: school.status,
          planTier: school.planTier,
          requestedPlan: school.requestedPlan,
          billingCycle: school.billingCycle,
          monthlyPrice: school.monthlyPrice,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/saas/onboarding:", error);
    return NextResponse.json(
      { error: "Failed to submit school package application" },
      { status: 500 },
    );
  }
}

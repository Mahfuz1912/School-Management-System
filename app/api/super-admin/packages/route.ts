import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { SAAS_PACKAGES } from "@/lib/plans";
import { getCustomPricingConfig } from "@/lib/saas-packages";

const packageSchema = z.object({
  tier: z.enum(["TRIAL", "BASIC", "PRO", "ENTERPRISE"]),
  name: z.string().trim().min(2).max(80),
  tagline: z.string().trim().min(2).max(200),
  monthlyPrice: z.coerce.number().int().min(0).max(10000000),
  yearlyPrice: z.coerce.number().int().min(0).max(100000000),
  maxStudents: z.coerce.number().int().min(1).max(100000),
  maxTeachers: z.coerce.number().int().min(1).max(10000),
  badge: z.string().trim().min(1).max(40),
  popular: z.boolean().default(false),
  features: z.array(z.string().trim().min(1)).default([]),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const session = await getSession();
  if (session?.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    let packages = await prisma.saasPackage.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    if (packages.length === 0) {
      await prisma.saasPackage.createMany({
        data: SAAS_PACKAGES.map((p, idx) => ({
          tier: p.tier,
          name: p.name,
          tagline: p.tagline,
          monthlyPrice: p.monthlyPrice,
          yearlyPrice: p.yearlyPrice,
          maxStudents: p.maxStudents,
          maxTeachers: p.maxTeachers,
          badge: p.badge,
          popular: Boolean(p.popular),
          features: p.features,
          sortOrder: idx,
          isActive: true,
        })),
      });
      packages = await prisma.saasPackage.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      });
    }

    const customPricing = await getCustomPricingConfig();
    return NextResponse.json({ packages, customPricing });
  } catch (error) {
    console.error("GET /api/super-admin/packages:", error);
    return NextResponse.json(
      {
        error:
          "Failed to load packages. Ensure the SaasPackage table exists in Supabase.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = packageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid package input" },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const created = await prisma.$transaction(async (tx) => {
      if (d.popular) {
        await tx.saasPackage.updateMany({
          where: { popular: true },
          data: { popular: false },
        });
      }
      return tx.saasPackage.create({ data: d });
    });

    revalidatePath("/");
    revalidatePath("/pricing");
    return NextResponse.json({ package: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/super-admin/packages:", error);
    return NextResponse.json(
      { error: "Failed to create package" },
      { status: 500 },
    );
  }
}

const customPricingSchema = z.object({
  perStudentPrice: z.coerce.number().int().min(1).max(10000),
  perStaffPrice: z.coerce.number().int().min(1).max(50000),
  minMonthlyPrice: z.coerce.number().int().min(0).max(1000000),
});

export async function PUT(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = customPricingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid custom pricing" },
        { status: 400 },
      );
    }

    await prisma.$executeRaw`
      INSERT INTO "SaasCustomPricing" ("id", "perStudentPrice", "perStaffPrice", "minMonthlyPrice", "updatedAt")
      VALUES ('default', ${parsed.data.perStudentPrice}, ${parsed.data.perStaffPrice}, ${parsed.data.minMonthlyPrice}, NOW())
      ON CONFLICT ("id") DO UPDATE
      SET "perStudentPrice" = EXCLUDED."perStudentPrice",
          "perStaffPrice" = EXCLUDED."perStaffPrice",
          "minMonthlyPrice" = EXCLUDED."minMonthlyPrice",
          "updatedAt" = NOW()
    `;

    revalidatePath("/");
    revalidatePath("/pricing");
    return NextResponse.json({ customPricing: parsed.data });
  } catch (error) {
    console.error("PUT /api/super-admin/packages:", error);
    return NextResponse.json(
      {
        error:
          "Failed to save custom rates. Ensure SaasCustomPricing table exists in Supabase.",
      },
      { status: 500 },
    );
  }
}

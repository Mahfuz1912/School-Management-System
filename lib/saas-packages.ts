import { prisma } from "@/lib/db";
import {
  DEFAULT_CUSTOM_PRICING,
  SAAS_PACKAGES,
  type CustomPricingConfig,
  type SaaSPackage,
} from "@/lib/plans";

/**
 * Loads active pricing cards from the database, falling back to static defaults
 * if the SaasPackage table is empty or not yet migrated.
 */
export async function getPublicSaasPackages(): Promise<SaaSPackage[]> {
  try {
    const rows = await prisma.saasPackage.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    if (rows.length === 0) {
      return SAAS_PACKAGES;
    }
    return rows.map((r) => ({
      id: r.id,
      tier: r.tier,
      name: r.name,
      tagline: r.tagline,
      monthlyPrice: r.monthlyPrice,
      yearlyPrice: r.yearlyPrice,
      maxStudents: r.maxStudents,
      maxTeachers: r.maxTeachers,
      badge: r.badge,
      popular: r.popular,
      features: r.features,
      sortOrder: r.sortOrder,
      isActive: r.isActive,
    }));
  } catch {
    return SAAS_PACKAGES;
  }
}

/**
 * Loads Super Admin configured per-student & per-staff rates for the Custom Package Builder.
 */
export async function getCustomPricingConfig(): Promise<CustomPricingConfig> {
  try {
    const rows = await prisma.$queryRaw<CustomPricingConfig[]>`
      SELECT "perStudentPrice", "perStaffPrice", "minMonthlyPrice"
      FROM "SaasCustomPricing"
      WHERE "id" = 'default'
      LIMIT 1
    `;
    return rows[0] ?? DEFAULT_CUSTOM_PRICING;
  } catch {
    return DEFAULT_CUSTOM_PRICING;
  }
}

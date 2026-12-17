export type PlanTierKey = "TRIAL" | "BASIC" | "PRO" | "ENTERPRISE";
export type BillingCycleKey = "MONTHLY" | "YEARLY";

export interface SaaSPackage {
  id?: string;
  tier: PlanTierKey;
  name: string;
  tagline: string;
  monthlyPrice: number; // BDT
  yearlyPrice: number; // BDT
  maxStudents: number;
  maxTeachers: number;
  badge: string;
  popular?: boolean;
  features: string[];
  sortOrder?: number;
  isActive?: boolean;
}

export const SAAS_PACKAGES: SaaSPackage[] = [
  {
    tier: "TRIAL",
    name: "14-Day Free Trial",
    tagline: "Test full school portals before upgrading",
    monthlyPrice: 0,
    yearlyPrice: 0,
    maxStudents: 150,
    maxTeachers: 25,
    badge: "Free Trial",
    features: [
      "Up to 150 Students & 25 Staff",
      "Dedicated /your-school Portal",
      "Attendance, Routine & Results",
      "Parent Portal & Fee Receipts",
    ],
  },
  {
    tier: "BASIC",
    name: "Starter Campus",
    tagline: "Ideal for primary & medium schools",
    monthlyPrice: 1500,
    yearlyPrice: 15000,
    maxStudents: 500,
    maxTeachers: 60,
    badge: "Starter",
    features: [
      "Up to 500 Students & 60 Staff",
      "Bulk CSV Student Import/Export",
      "Custom GPA / CGPA Grading Scales",
      "Printable Marksheets & Fee Receipts",
    ],
  },
  {
    tier: "PRO",
    name: "Pro Campus",
    tagline: "Built for large high schools & colleges",
    monthlyPrice: 3500,
    yearlyPrice: 35000,
    maxStudents: 2500,
    maxTeachers: 200,
    badge: "Most Popular",
    popular: true,
    features: [
      "Up to 2,500 Students & 200 Staff",
      "Full Role-Targeted Notice Board",
      "Headteacher Analytics & Leave Flow",
      "Priority Onboarding & Support",
    ],
  },
  {
    tier: "ENTERPRISE",
    name: "Enterprise Group",
    tagline: "High-capacity institutions & academies",
    monthlyPrice: 7500,
    yearlyPrice: 75000,
    maxStudents: 10000,
    maxTeachers: 500,
    badge: "Enterprise",
    features: [
      "Up to 10,000 Students & 500 Staff",
      "Custom Branding & Directory Listing",
      "Dedicated Super Admin SLA",
      "All Future Platform Modules",
    ],
  },
];

export function getPackageByTier(tier: string): SaaSPackage {
  return (
    SAAS_PACKAGES.find((p) => p.tier === tier) ?? SAAS_PACKAGES[0]
  );
}

export function getPackagePrice(
  tier: string,
  cycle: BillingCycleKey = "MONTHLY",
): number {
  const pkg = getPackageByTier(tier);
  return cycle === "YEARLY" ? pkg.yearlyPrice : pkg.monthlyPrice;
}

export interface CustomPricingConfig {
  perStudentPrice: number;
  perStaffPrice: number;
  minMonthlyPrice: number;
}

export const DEFAULT_CUSTOM_PRICING: CustomPricingConfig = {
  perStudentPrice: 5,
  perStaffPrice: 15,
  minMonthlyPrice: 500,
};

/**
 * Calculates BDT price for a custom student + staff capacity package.
 * Uses configurable per-student and per-staff rates (with 2 months free on yearly).
 */
export function calculateCustomPackagePrice(
  students: number,
  teachers: number,
  cycle: BillingCycleKey = "MONTHLY",
  config: CustomPricingConfig = DEFAULT_CUSTOM_PRICING,
): number {
  const safeStudents = Math.max(50, Math.min(100000, Math.round(students)));
  const safeTeachers = Math.max(5, Math.min(10000, Math.round(teachers)));
  const monthly = Math.max(
    config.minMonthlyPrice,
    safeStudents * config.perStudentPrice + safeTeachers * config.perStaffPrice,
  );
  return cycle === "YEARLY" ? monthly * 10 : monthly;
}

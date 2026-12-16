import type { SchoolStatus } from "@prisma/client";

const RESERVED_SLUGS = new Set([
  "admin",
  "account",
  "headteacher",
  "teacher",
  "student",
  "parent",
  "super-admin",
  "login",
  "register",
  "onboarding",
  "result-lookup",
  "api",
  "s",
  "www",
]);

/**
 * Normalizes a school name or custom slug into a lowercase URL-safe slug.
 */
export function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug.toLowerCase());
}

/**
 * Checks whether a tenant school is active (not suspended and trial not expired).
 */
export function isSchoolAccessible(school: {
  status: SchoolStatus;
  trialEndsAt: Date | null;
}): { ok: true } | { ok: false; reason: string } {
  if (school.status === "PENDING") {
    return {
      ok: false,
      reason:
        "Your school application is awaiting Super Admin approval. You will be able to access your dashboard once approved.",
    };
  }
  if (school.status === "REJECTED") {
    return {
      ok: false,
      reason:
        "This school application was not approved. Please contact platform support.",
    };
  }
  if (school.status === "SUSPENDED") {
    return {
      ok: false,
      reason:
        "This school account is currently suspended. Contact platform support.",
    };
  }
  if (
    school.status === "TRIAL" &&
    school.trialEndsAt &&
    school.trialEndsAt.getTime() < Date.now()
  ) {
    return {
      ok: false,
      reason:
        "This school's free trial has expired. Please upgrade or contact support.",
    };
  }
  return { ok: true };
}

/**
 * Checks whether adding `addCount` records stays within the tenant quota.
 */
export function checkTenantQuota(
  currentCount: number,
  maxLimit: number,
  addCount = 1,
): { ok: true } | { ok: false; reason: string } {
  if (currentCount + addCount > maxLimit) {
    return {
      ok: false,
      reason: `Plan limit reached (${currentCount}/${maxLimit}). Upgrade your plan to add more.`,
    };
  }
  return { ok: true };
}

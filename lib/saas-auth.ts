import { getDashboardPath, getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { PlanTierKey } from "@/lib/plans";
import type { LandingAuthUser } from "@/components/landing-interactive";

/**
 * Resolves the current session into a lightweight navbar user summary
 * (and purchased plan tier for logged-in buyers) for the public SaaS shell.
 */
export async function getLandingAuthUser(): Promise<LandingAuthUser | null> {
  const session = await getSession();
  if (!session) return null;

  if (session.role === "ADMIN") {
    const buyer = await prisma.user
      .findUnique({
        where: { id: session.userId },
        select: {
          school: {
            select: {
              status: true,
              planTier: true,
              requestedPlan: true,
            },
          },
        },
      })
      .catch(() => null);

    const school = buyer?.school ?? null;
    const activePlanTier = school
      ? ((school.status === "PENDING"
          ? school.requestedPlan || school.planTier
          : school.planTier) as PlanTierKey)
      : null;

    return {
      label: "Buyer Account",
      role: session.role,
      dashboardHref: "/account",
      activePlanTier,
    };
  }

  return {
    label:
      session.role === "SUPER_ADMIN"
        ? "Super Admin"
        : session.role.charAt(0) + session.role.slice(1).toLowerCase(),
    role: session.role,
    dashboardHref: getDashboardPath(session.role),
    activePlanTier: null,
  };
}

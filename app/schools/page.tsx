import { prisma } from "@/lib/db";
import { getLandingAuthUser } from "@/lib/saas-auth";
import { SaasNavbar } from "@/components/saas-navbar";
import { SaasFooter } from "@/components/saas-footer";
import { InteractiveSchoolsDirectory } from "@/components/landing-interactive";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Approved Schools Directory | SUPA Campus",
  description:
    "Browse approved schools on SUPA Campus and open their portal or result lookup.",
};

export default async function SchoolsDirectoryPage() {
  const [authUser, schools] = await Promise.all([
    getLandingAuthUser(),
    prisma.school
      .findMany({
        where: { status: { in: ["TRIAL", "ACTIVE"] } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          slug: true,
          name: true,
          eiin: true,
          address: true,
          logoUrl: true,
          motto: true,
        },
      })
      .catch(() => []),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <SaasNavbar authUser={authUser} />
      <main className="flex-1">
        <InteractiveSchoolsDirectory schools={schools} />
      </main>
      <SaasFooter />
    </div>
  );
}

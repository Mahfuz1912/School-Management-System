import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { isReservedSlug, isSchoolAccessible } from "@/lib/tenant";
import { SchoolPackageExpired } from "@/components/school-package-expired";

export default async function SchoolResultLookupRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const normalizedSlug = slug.toLowerCase();

  if (isReservedSlug(normalizedSlug)) {
    notFound();
  }

  const school = await prisma.school.findUnique({
    where: { slug: normalizedSlug },
    select: {
      name: true,
      slug: true,
      status: true,
      trialEndsAt: true,
      approvedAt: true,
      billingCycle: true,
    },
  });

  if (!school) {
    notFound();
  }

  const access = isSchoolAccessible(school);
  if (!access.ok) {
    if (access.expired) {
      return (
        <SchoolPackageExpired
          schoolName={school.name}
          slug={school.slug}
          reason={access.reason}
        />
      );
    }
    notFound();
  }

  redirect(`/result-lookup?school=${encodeURIComponent(school.slug)}`);
}

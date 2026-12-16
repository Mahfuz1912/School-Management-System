import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { isReservedSlug, isSchoolAccessible } from "@/lib/tenant";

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
    select: { slug: true, status: true, trialEndsAt: true },
  });

  if (!school || !isSchoolAccessible(school).ok) {
    notFound();
  }

  redirect(`/result-lookup?school=${encodeURIComponent(school.slug)}`);
}

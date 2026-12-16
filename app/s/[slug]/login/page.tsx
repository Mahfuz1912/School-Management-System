import { redirect } from "next/navigation";

export default async function LegacySchoolLoginRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/${encodeURIComponent(slug.toLowerCase())}/login`);
}

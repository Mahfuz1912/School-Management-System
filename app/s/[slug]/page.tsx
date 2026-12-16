import { redirect } from "next/navigation";

export default async function LegacySchoolRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/${encodeURIComponent(slug.toLowerCase())}`);
}

import { getLandingAuthUser } from "@/lib/saas-auth";
import { SaasNavbar } from "@/components/saas-navbar";
import { SaasFooter } from "@/components/saas-footer";
import { InteractiveFaqSection } from "@/components/landing-interactive";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "FAQ & Support | SUPA Campus",
  description:
    "Frequently asked questions about school onboarding, tenant isolation, and upgrades.",
};

export default async function FaqPage() {
  const authUser = await getLandingAuthUser();

  return (
    <div className="flex min-h-screen flex-col">
      <SaasNavbar authUser={authUser} />
      <main className="flex-1">
        <InteractiveFaqSection />
      </main>
      <SaasFooter />
    </div>
  );
}

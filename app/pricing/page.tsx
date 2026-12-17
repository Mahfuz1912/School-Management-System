import { getLandingAuthUser } from "@/lib/saas-auth";
import {
  getCustomPricingConfig,
  getPublicSaasPackages,
} from "@/lib/saas-packages";
import { SaasNavbar } from "@/components/saas-navbar";
import { SaasFooter } from "@/components/saas-footer";
import { InteractivePricingSection } from "@/components/landing-interactive";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Pricing & Packages | SUPA Campus",
  description:
    "Transparent monthly and yearly SaaS packages for schools, madrasahs, and colleges.",
};

export default async function PricingPage() {
  const [authUser, packages, customPricing] = await Promise.all([
    getLandingAuthUser(),
    getPublicSaasPackages(),
    getCustomPricingConfig(),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <SaasNavbar authUser={authUser} />
      <main className="flex-1">
        <InteractivePricingSection
          activePlanTier={authUser?.activePlanTier}
          packages={packages}
          customPricing={customPricing}
        />
      </main>
      <SaasFooter />
    </div>
  );
}

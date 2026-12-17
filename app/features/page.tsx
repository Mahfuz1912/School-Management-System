import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { getLandingAuthUser } from "@/lib/saas-auth";
import { SaasNavbar } from "@/components/saas-navbar";
import { SaasFooter } from "@/components/saas-footer";
import { InteractiveRoleShowcase } from "@/components/landing-interactive";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Features & Role Portals | SUPA Campus",
  description:
    "Explore the 5 role-isolated portals and academic operations built into SUPA Campus.",
};

export default async function FeaturesPage() {
  const authUser = await getLandingAuthUser();

  return (
    <div className="flex min-h-screen flex-col">
      <SaasNavbar authUser={authUser} />
      <main className="flex-1">
        <section className="bg-slate-950 py-14 text-white">
          <div className="mx-auto max-w-7xl px-4 text-center">
            <Badge
              variant="outline"
              className="mb-3 border-amber-400/30 bg-amber-400/10 text-amber-300"
            >
              <Sparkles className="mr-1.5 size-3.5 text-amber-400" />
              Platform Architecture
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight md:text-5xl">
              5 Dedicated Portals, One Unified Campus
            </h1>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-300 md:text-base">
              Every approved school receives strict tenant isolation with
              purpose-built dashboards for Admin, Headteacher, Teacher, Student,
              and Parent.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Button
                asChild
                className="bg-amber-400 font-semibold text-slate-950 hover:bg-amber-300"
              >
                <Link href="/pricing">
                  View Packages
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>
        <InteractiveRoleShowcase />
      </main>
      <SaasFooter />
    </div>
  );
}

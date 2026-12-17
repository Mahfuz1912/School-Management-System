"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Check,
  Shield,
  GraduationCap,
  BookOpen,
  Users,
  Baby,
  ArrowRight,
  Search,
  ExternalLink,
  ChevronDown,
  Building2,
  Menu,
  X,
  LogIn,
  LogOut,
  UserCircle2,
  ShieldCheck,
  Sparkles,
  MapPin,
} from "lucide-react";
import { createBrowserClient } from "@/lib/supabase-browser";
import {
  DEFAULT_CUSTOM_PRICING,
  SAAS_PACKAGES,
  type BillingCycleKey,
  type CustomPricingConfig,
  type PlanTierKey,
  type SaaSPackage,
  calculateCustomPackagePrice,
} from "@/lib/plans";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ListedSchool {
  id: string;
  slug: string;
  name: string;
  eiin: string;
  address: string;
  logoUrl: string | null;
  motto: string | null;
}

const ROLE_SHOWCASE = [
  {
    key: "ADMIN",
    label: "School Admin",
    icon: Shield,
    accent: "from-blue-500/15 to-indigo-500/10 text-blue-600 dark:text-blue-400",
    headline: "Complete Campus Command Center",
    summary:
      "Configure classes, sections, subjects, teachers, routines, fees, study years, and grading rules with CSV bulk import and printable marksheets.",
    bullets: [
      "Student enrollment & bulk CSV import with automatic ID & password generation",
      "Fee invoice generation (single or whole class) & official payment receipts",
      "Exam publishing toggle, merit ranking & bulk class promotion",
    ],
  },
  {
    key: "HEADTEACHER",
    label: "Headteacher",
    icon: GraduationCap,
    accent: "from-violet-500/15 to-purple-500/10 text-violet-600 dark:text-violet-400",
    headline: "Academic Oversight & Staff Approvals",
    summary:
      "Monitor school-wide attendance trends, approve or reject teacher leave applications, inspect student report cards, and publish campus notices.",
    bullets: [
      "30-day student & teacher attendance trend analytics",
      "One-click teacher leave review with academic-year leave balance tracking",
      "Student-level exam report cards & subject-wise averages",
    ],
  },
  {
    key: "TEACHER",
    label: "Teacher",
    icon: BookOpen,
    accent: "from-emerald-500/15 to-teal-500/10 text-emerald-600 dark:text-emerald-400",
    headline: "Daily Attendance, Check-In & Marks Entry",
    summary:
      "Mark assigned class attendance, enter exam marks with automatic edit audit logs, check in daily, and view personalized teaching routines.",
    bullets: [
      "Role-scoped attendance & mark entry restricted to assigned subjects",
      "Full audit trail on any attendance or exam mark updates",
      "Personal daily routine, self check-in & leave request tracking",
    ],
  },
  {
    key: "STUDENT",
    label: "Student",
    icon: Users,
    accent: "from-sky-500/15 to-cyan-500/10 text-sky-600 dark:text-sky-400",
    headline: "Personal Academic & Fee Dashboard",
    summary:
      "View today's schedule, monthly attendance rate, published exam grades/GPA, printable report cards, fee receipts, and targeted notices.",
    bullets: [
      "Forced first-login password change & lockout protection",
      "Printable report cards & official paid fee receipts",
      "Self-editable contact phone & address profile",
    ],
  },
  {
    key: "PARENT",
    label: "Parent / Guardian",
    icon: Baby,
    accent: "from-amber-500/15 to-orange-500/10 text-amber-600 dark:text-amber-400",
    headline: "Phone OTP Multi-Child Monitoring",
    summary:
      "Guardians sign in via SMS OTP to monitor all linked children's attendance history, published exam results, class routines, notices, and fees.",
    bullets: [
      "Automatic multi-child linking by verified guardian phone number",
      "Monthly attendance calendar filter & class timetable visibility",
      "Printable fee receipts & exam report cards from home",
    ],
  },
];

const FAQS = [
  {
    q: "How do I purchase or register a school package?",
    a: "Click any package on this page to open the onboarding portal. You will first sign in or create an account (mandatory), select your package (Free Trial, Starter, Pro, or Enterprise), and submit your school details. Once the Super Admin approves your request, your school portal goes live.",
  },
  {
    q: "How is each school's data kept isolated?",
    a: "Every school runs as an isolated tenant with its own dedicated public URL (/your-school), unique student ID sequence, grading rules, staff accounts, and fee records scoped strictly by school ID.",
  },
  {
    q: "Can parents monitor multiple children at once?",
    a: "Yes. Parents authenticate using their phone number via SMS OTP and can switch between all children linked to their guardian phone number from the Parent Portal.",
  },
  {
    q: "Can we upgrade our student or staff capacity later?",
    a: "Yes. Whenever your campus grows, the Platform Super Admin can upgrade your tier and increase student/teacher quotas immediately without affecting existing school data.",
  },
];

export interface LandingAuthUser {
  label: string;
  role: string;
  dashboardHref: string;
  activePlanTier?: PlanTierKey | null;
}

export function LandingAuthControls({
  authUser,
}: {
  authUser: LandingAuthUser | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [loggingOut, setLoggingOut] = useState(false);
  const loginHref = pathname
    ? `/onboarding?next=${encodeURIComponent(pathname)}`
    : "/onboarding";

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const supabase = createBrowserClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore Supabase client errors if unconfigured
    }
    await fetch("/api/auth/signout", { method: "POST" });
    setLoggingOut(false);
    router.refresh();
  };

  if (authUser) {
    return (
      <div className="hidden items-center gap-2 sm:flex">
        <Link
          href={authUser.dashboardHref}
          title={`${authUser.label} Dashboard`}
          aria-label={`${authUser.label} Profile`}
          className="flex size-9 items-center justify-center rounded-full border border-slate-200 bg-slate-950 text-amber-400 shadow-xs transition-all hover:scale-105 hover:bg-slate-800"
        >
          <UserCircle2 className="size-5" />
        </Link>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="border-slate-200 text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
          disabled={loggingOut}
          onClick={handleLogout}
        >
          <LogOut className="mr-1.5 size-4" />
          {loggingOut ? "Logging out..." : "Logout"}
        </Button>
      </div>
    );
  }

  return (
    <div className="hidden items-center gap-2 sm:flex">
      <Button
        variant="ghost"
        size="sm"
        className="text-slate-600 hover:bg-slate-100 hover:text-slate-950"
        asChild
      >
        <Link href="/super-admin/login">
          <ShieldCheck className="mr-1.5 size-4 text-amber-600" />
          Super Admin
        </Link>
      </Button>
      <Button
        size="sm"
        className="bg-slate-950 text-white hover:bg-slate-800"
        asChild
      >
        <Link href={loginHref}>
          <LogIn className="mr-1.5 size-4 text-amber-400" />
          Login
        </Link>
      </Button>
    </div>
  );
}

export function MobileLandingNav({
  authUser,
}: {
  authUser: LandingAuthUser | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const loginHref = pathname
    ? `/onboarding?next=${encodeURIComponent(pathname)}`
    : "/onboarding";

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const supabase = createBrowserClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore
    }
    await fetch("/api/auth/signout", { method: "POST" });
    setLoggingOut(false);
    setOpen(false);
    router.refresh();
  };

  return (
    <div className="lg:hidden">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? <X className="size-4" /> : <Menu className="size-4" />}
      </Button>

      {open && (
        <div className="border-slate-200 bg-white/95 absolute inset-x-0 top-full z-50 border-b px-4 py-4 shadow-xl backdrop-blur-xl">
          <nav className="flex flex-col gap-1 text-sm font-medium">
            {[
              { href: "/", label: "Home" },
              { href: "/features", label: "Features" },
              { href: "/pricing", label: "Pricing" },
              { href: "/schools", label: "Schools" },
              { href: "/faq", label: "FAQ" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-200 pt-3 sm:grid-cols-2">
            {authUser ? (
              <>
                <Button variant="outline" size="sm" className="border-slate-200" asChild>
                  <Link
                    href={authUser.dashboardHref}
                    onClick={() => setOpen(false)}
                  >
                    <UserCircle2 className="mr-1.5 size-4 text-slate-950" />
                    {authUser.label}
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={loggingOut}
                  onClick={handleLogout}
                >
                  <LogOut className="mr-1.5 size-4" />
                  {loggingOut ? "Logging out..." : "Logout"}
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" asChild>
                  <Link
                    href="/super-admin/login"
                    onClick={() => setOpen(false)}
                  >
                    <ShieldCheck className="mr-1.5 size-4 text-amber-600" />
                    Super Admin
                  </Link>
                </Button>
                <Button size="sm" className="bg-slate-950 text-white hover:bg-slate-800" asChild>
                  <Link href={loginHref} onClick={() => setOpen(false)}>
                    <LogIn className="mr-1.5 size-4 text-amber-400" />
                    Login
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function InteractivePricingSection({
  activePlanTier = null,
  packages,
  customPricing = DEFAULT_CUSTOM_PRICING,
}: {
  activePlanTier?: PlanTierKey | null;
  packages?: SaaSPackage[];
  customPricing?: CustomPricingConfig;
}) {
  const [cycle, setCycle] = useState<BillingCycleKey>("MONTHLY");
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [customStudents, setCustomStudents] = useState(1000);
  const [customTeachers, setCustomTeachers] = useState(100);

  const pkgList = packages && packages.length > 0 ? packages : SAAS_PACKAGES;
  const lockedTier = activePlanTier ?? null;
  const defaultKey =
    (pkgList.find((p) => p.popular)?.id ?? pkgList.find((p) => p.popular)?.tier) ||
    (pkgList[0]?.id ?? pkgList[0]?.tier ?? "PRO");
  const lockedPkg = lockedTier
    ? pkgList.find((p) => p.tier === lockedTier)
    : undefined;
  const lockedKey = lockedPkg ? (lockedPkg.id ?? lockedPkg.tier) : null;
  const activeKey = lockedKey ?? hoveredKey ?? defaultKey;
  const customPrice = calculateCustomPackagePrice(
    customStudents,
    customTeachers,
    cycle,
    customPricing,
  );

  return (
    <section
      id="plans"
      className="relative overflow-hidden border-y border-slate-200 bg-white py-24"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-slate-50 to-transparent"
      />
      <div className="relative mx-auto max-w-7xl px-4">
        <div className="mx-auto max-w-2xl text-center">
          <Badge
            variant="outline"
            className="mb-3 border-slate-300 bg-slate-50 text-slate-900"
          >
            <Sparkles className="mr-1.5 size-3.5 text-amber-500" />
            Transparent SaaS Packages
          </Badge>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-950 md:text-4xl">
            Simple Pricing for Every School Size
          </h2>
          <p className="mt-3 text-sm text-slate-600 md:text-base">
            Sign in, pick your plan, and submit your campus request. Super
            Admin reviews and activates your dedicated portal.
          </p>

          <div className="mt-7 inline-flex items-center rounded-full border border-slate-200 bg-slate-100 p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setCycle("MONTHLY")}
              className={`rounded-full px-5 py-2 text-xs font-semibold transition-all ${
                cycle === "MONTHLY"
                  ? "bg-slate-950 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-950"
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setCycle("YEARLY")}
              className={`flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold transition-all ${
                cycle === "YEARLY"
                  ? "bg-slate-950 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-950"
              }`}
            >
              Yearly Billing
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                2 Months Free
              </span>
            </button>
          </div>
        </div>

        <div
          className="mt-14 grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-4"
          onMouseLeave={() => {
            if (!lockedTier) setHoveredKey(null);
          }}
        >
          {pkgList.map((p) => {
            const cardKey = p.id ?? p.tier;
            const price = cycle === "YEARLY" ? p.yearlyPrice : p.monthlyPrice;
            const effectiveMonthly =
              cycle === "YEARLY" && price > 0 ? Math.round(price / 12) : null;
            const isPopular = activeKey === cardKey;
            const isPurchasedPlan = lockedTier === p.tier;

            return (
              <Card
                key={cardKey}
                onMouseEnter={() => {
                  if (!lockedTier) setHoveredKey(cardKey);
                }}
                onFocusCapture={() => {
                  if (!lockedTier) setHoveredKey(cardKey);
                }}
                className={`relative flex flex-col justify-between overflow-hidden rounded-2xl transition-all duration-300 ease-out ${
                  isPopular
                    ? "z-10 border-amber-400/60 bg-slate-950 text-white shadow-2xl ring-2 ring-amber-400/25 lg:-translate-y-1.5 lg:scale-[1.02]"
                    : "border-slate-200 bg-white text-slate-900 shadow-sm"
                }`}
              >
                <div
                  className={`h-1.5 w-full transition-opacity duration-300 ${
                    isPopular
                      ? "bg-gradient-to-r from-amber-400 via-teal-400 to-amber-400 opacity-100"
                      : "opacity-0"
                  }`}
                />

                <div>
                  <CardHeader className="pb-4">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle
                        className={`text-lg font-bold ${
                          isPopular ? "text-white" : "text-slate-950"
                        }`}
                      >
                        {p.name}
                      </CardTitle>
                      <Badge
                        className={
                          isPopular
                            ? "border-amber-400/40 bg-amber-400 text-slate-950 font-semibold"
                            : "bg-slate-100 text-slate-700 border-slate-200"
                        }
                      >
                        {isPurchasedPlan ? "Your Plan" : p.badge}
                      </Badge>
                    </div>

                    <div className="pt-4">
                      <div className="flex items-baseline gap-1">
                        <span
                          className={`text-4xl font-extrabold tracking-tight ${
                            isPopular ? "text-white" : "text-slate-950"
                          }`}
                        >
                          ৳{price.toLocaleString()}
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            isPopular ? "text-slate-300" : "text-slate-500"
                          }`}
                        >
                          /{cycle === "YEARLY" ? "year" : "month"}
                        </span>
                      </div>
                      {effectiveMonthly !== null ? (
                        <p
                          className={`mt-1 text-[11px] font-medium ${
                            isPopular ? "text-emerald-400" : "text-emerald-700"
                          }`}
                        >
                          Effective ৳{effectiveMonthly.toLocaleString()}/month
                          billed yearly
                        </p>
                      ) : (
                        <p
                          className={`mt-1 text-[11px] ${
                            isPopular ? "text-slate-400" : "text-slate-500"
                          }`}
                        >
                          {price === 0
                            ? "14-day full-featured evaluation"
                            : "Billed monthly, cancel anytime"}
                        </p>
                      )}
                    </div>

                    <p
                      className={`pt-2 text-xs leading-relaxed ${
                        isPopular ? "text-slate-300" : "text-slate-600"
                      }`}
                    >
                      {p.tagline}
                    </p>

                    <div className="mt-4 grid grid-cols-2 gap-2 pt-1">
                      <div
                        className={`rounded-lg border px-2.5 py-2 text-center ${
                          isPopular
                            ? "border-white/10 bg-white/5"
                            : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <p
                          className={`text-xs font-bold ${
                            isPopular ? "text-amber-400" : "text-slate-950"
                          }`}
                        >
                          {p.maxStudents.toLocaleString()}
                        </p>
                        <p
                          className={`text-[10px] ${
                            isPopular ? "text-slate-400" : "text-slate-500"
                          }`}
                        >
                          Students
                        </p>
                      </div>
                      <div
                        className={`rounded-lg border px-2.5 py-2 text-center ${
                          isPopular
                            ? "border-white/10 bg-white/5"
                            : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <p
                          className={`text-xs font-bold ${
                            isPopular ? "text-teal-400" : "text-slate-950"
                          }`}
                        >
                          {p.maxTeachers.toLocaleString()}
                        </p>
                        <p
                          className={`text-[10px] ${
                            isPopular ? "text-slate-400" : "text-slate-500"
                          }`}
                        >
                          Staff &amp; Teachers
                        </p>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent
                    className={`space-y-2.5 border-t pt-5 ${
                      isPopular ? "border-white/10" : "border-slate-100"
                    }`}
                  >
                    {p.features.map((feat) => (
                      <div
                        key={feat}
                        className={`flex items-start gap-2.5 text-xs leading-relaxed ${
                          isPopular ? "text-slate-200" : "text-slate-700"
                        }`}
                      >
                        <div
                          className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full ${
                            isPopular
                              ? "bg-amber-400/20 text-amber-400"
                              : "bg-emerald-500/15 text-emerald-600"
                          }`}
                        >
                          <Check className="size-3" />
                        </div>
                        <span>{feat}</span>
                      </div>
                    ))}
                  </CardContent>
                </div>

                <div className="p-6 pt-4">
                  <Button
                    asChild
                    className={`w-full font-semibold ${
                      isPopular
                        ? "bg-amber-400 text-slate-950 hover:bg-amber-300"
                        : "bg-slate-950 text-white hover:bg-slate-800"
                    }`}
                  >
                    <Link
                      href={
                        isPurchasedPlan
                          ? "/account"
                          : `/onboarding?plan=${p.tier}&billing=${cycle}${p.id ? `&pkgId=${encodeURIComponent(p.id)}` : ""}`
                      }
                    >
                      {isPurchasedPlan
                        ? "Manage Current Plan"
                        : price === 0
                          ? "Start Free Trial"
                          : "Choose Package"}
                      <ArrowRight className="ml-1.5 size-4" />
                    </Link>
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Custom Student + Staff Package Builder Card */}
        <Card className="mt-10 overflow-hidden rounded-2xl border-slate-200 bg-slate-50 shadow-sm">
          <CardContent className="grid items-center gap-6 p-6 md:grid-cols-12 md:p-8">
            <div className="space-y-2 md:col-span-5">
              <Badge
                variant="outline"
                className="border-amber-500/40 bg-amber-50 text-amber-800"
              >
                <Sparkles className="mr-1.5 size-3 text-amber-600" />
                Custom Package Builder
              </Badge>
              <h3 className="text-xl font-extrabold text-slate-950">
                Build Your Own Campus Capacity
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Need exact limits? Enter your desired Student &amp; Staff counts
                to generate a tailored package (৳{customPricing.perStudentPrice}
                /student + ৳{customPricing.perStaffPrice}/staff per month, min ৳
                {customPricing.minMonthlyPrice}/mo).
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 md:col-span-4">
              <div className="space-y-1">
                <label
                  htmlFor="custom-students"
                  className="text-xs font-semibold text-slate-700"
                >
                  Students (min 50)
                </label>
                <Input
                  id="custom-students"
                  type="number"
                  min={50}
                  max={100000}
                  step={50}
                  value={customStudents}
                  onChange={(e) =>
                    setCustomStudents(Math.max(50, Number(e.target.value) || 50))
                  }
                  className="bg-white font-mono"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="custom-teachers"
                  className="text-xs font-semibold text-slate-700"
                >
                  Staff / Teachers (min 5)
                </label>
                <Input
                  id="custom-teachers"
                  type="number"
                  min={5}
                  max={10000}
                  step={5}
                  value={customTeachers}
                  onChange={(e) =>
                    setCustomTeachers(Math.max(5, Number(e.target.value) || 5))
                  }
                  className="bg-white font-mono"
                />
              </div>
            </div>

            <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 md:col-span-3">
              <div>
                <p className="text-[11px] font-medium text-slate-500">
                  Estimated Custom Price
                </p>
                <p className="text-2xl font-extrabold text-slate-950">
                  ৳{customPrice.toLocaleString()}
                  <span className="text-xs font-medium text-slate-500">
                    /{cycle === "YEARLY" ? "year" : "month"}
                  </span>
                </p>
              </div>
              <Button
                asChild
                className="w-full bg-slate-950 font-semibold text-white hover:bg-slate-800"
              >
                <Link
                  href={`/onboarding?plan=ENTERPRISE&billing=${cycle}&custom=1&students=${customStudents}&teachers=${customTeachers}`}
                >
                  Buy Custom Package
                  <ArrowRight className="ml-1.5 size-4 text-amber-400" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
          <span>Instant Tenant Provisioning</span>
          <span>•</span>
          <span>Super Admin Verified Activation</span>
          <span>•</span>
          <span>Dedicated /school-slug Public Portal</span>
        </div>
      </div>
    </section>
  );
}

export function InteractiveRoleShowcase() {
  const [activeKey, setActiveKey] = useState(ROLE_SHOWCASE[0].key);
  const current =
    ROLE_SHOWCASE.find((r) => r.key === activeKey) ?? ROLE_SHOWCASE[0];
  const Icon = current.icon;

  return (
    <section id="roles" className="bg-background py-24">
      <div className="mx-auto max-w-7xl px-4">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="outline" className="mb-3">
            Unified Workspace
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
            Purpose-Built Portal for Every Role
          </h2>
          <p className="text-muted-foreground mt-3 text-sm md:text-base">
            Explore how each stakeholder interacts inside your approved school
            workspace.
          </p>
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-2">
          {ROLE_SHOWCASE.map((r) => {
            const RIcon = r.icon;
            const active = r.key === activeKey;
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => setActiveKey(r.key)}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all ${
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "bg-card text-muted-foreground hover:border-foreground/20 hover:text-foreground"
                }`}
              >
                <RIcon className="size-4" />
                {r.label}
              </button>
            );
          })}
        </div>

        <Card className="mx-auto mt-8 max-w-4xl overflow-hidden shadow-sm">
          <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-sky-500 to-indigo-500" />
          <CardContent className="grid gap-8 p-6 md:grid-cols-5 md:p-8">
            <div className="flex flex-col justify-between space-y-4 md:col-span-2">
              <div className="space-y-3">
                <div
                  className={`flex size-12 items-center justify-center rounded-xl bg-gradient-to-br ${current.accent}`}
                >
                  <Icon className="size-6" />
                </div>
                <Badge variant="secondary">{current.label}</Badge>
                <h3 className="text-xl font-bold">{current.headline}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {current.summary}
                </p>
              </div>
              <div>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/login">
                    Open Role Login
                    <ArrowRight className="ml-1.5 size-3.5" />
                  </Link>
                </Button>
              </div>
            </div>
            <div className="bg-muted/40 flex flex-col justify-center space-y-3.5 rounded-xl border p-5 md:col-span-3">
              {current.bullets.map((b) => (
                <div key={b} className="flex items-start gap-3 text-sm">
                  <div className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <Check className="size-3.5" />
                  </div>
                  <span className="leading-relaxed">{b}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

export function InteractiveSchoolsDirectory({
  schools,
}: {
  schools: ListedSchool[];
}) {
  const [query, setQuery] = useState("");
  const filtered = schools.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.eiin.toLowerCase().includes(q) ||
      s.address.toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q)
    );
  });

  return (
    <section id="schools" className="bg-background py-24">
      <div className="mx-auto max-w-7xl px-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge variant="outline" className="mb-3">
              Live Tenants ({schools.length})
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight">
              Approved Schools Directory
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Find your school to sign in to your portal or verify published
              exam results.
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative min-w-60 flex-1 sm:flex-initial">
              <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                placeholder="Search school name or EIIN..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button asChild>
              <Link href="/onboarding">Register Your School</Link>
            </Button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <Card className="mt-8">
            <CardContent className="py-12 text-center">
              <Building2 className="text-muted-foreground mx-auto mb-3 size-8" />
              <p className="text-muted-foreground text-sm">
                {schools.length === 0
                  ? "No approved schools listed yet. Select a package to register your school!"
                  : "No matching schools found."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((school) => (
              <Card
                key={school.id}
                className="flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3.5">
                    {school.logoUrl ? (
                      <Image
                        src={school.logoUrl}
                        alt={school.name}
                        width={48}
                        height={48}
                        className="size-12 shrink-0 rounded-xl border object-cover"
                      />
                    ) : (
                      <div className="bg-primary/10 flex size-12 shrink-0 items-center justify-center rounded-xl">
                        <GraduationCap className="text-primary size-6" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold">{school.name}</h3>
                      <div className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
                        <span>EIIN: {school.eiin}</span>
                        <span>·</span>
                        <span className="bg-muted rounded px-1.5 py-0.5 font-mono text-[11px]">
                          /{school.slug}
                        </span>
                      </div>
                      <p className="text-muted-foreground mt-1.5 flex items-center gap-1 text-xs">
                        <MapPin className="size-3 shrink-0" />
                        <span className="line-clamp-1">{school.address}</span>
                      </p>
                    </div>
                  </div>
                  {school.motto && (
                    <p className="text-muted-foreground mt-3 line-clamp-2 border-l-2 pl-2.5 text-xs italic">
                      &ldquo;{school.motto}&rdquo;
                    </p>
                  )}
                </CardContent>
                <div className="bg-muted/20 flex flex-wrap gap-2 border-t px-6 py-3">
                  <Button asChild size="sm" variant="default" className="flex-1">
                    <Link href={`/${school.slug}`}>
                      Portal
                      <ExternalLink className="ml-1.5 size-3.5" />
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/${school.slug}/login`}>Sign In</Link>
                  </Button>
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/${school.slug}/result-lookup`}>
                      Results
                    </Link>
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function InteractiveFaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section id="faq" className="bg-muted/35 border-t py-20">
      <div className="mx-auto max-w-3xl px-4">
        <div className="text-center">
          <Badge variant="outline" className="bg-background mb-3">
            FAQ
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="text-muted-foreground mt-2 text-sm">
            Common answers about onboarding, tenant isolation, and upgrades.
          </p>
        </div>

        <div className="mt-10 space-y-3">
          {FAQS.map((item, idx) => {
            const open = openIdx === idx;
            return (
              <div
                key={item.q}
                className="bg-card overflow-hidden rounded-xl border shadow-2xs transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(open ? null : idx)}
                  className="hover:bg-muted/30 flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold transition-colors"
                  aria-expanded={open}
                  aria-controls={`faq-answer-${idx}`}
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`text-muted-foreground size-4 shrink-0 transition-transform duration-200 ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {open && (
                  <p id={`faq-answer-${idx}`} className="text-muted-foreground border-t px-5 py-3.5 text-sm leading-relaxed">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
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
import { SAAS_PACKAGES, type BillingCycleKey } from "@/lib/plans";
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
}

export function LandingAuthControls({
  authUser,
}: {
  authUser: LandingAuthUser | null;
}) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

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
        <Button variant="outline" size="sm" className="gap-1.5" asChild>
          <Link href={authUser.dashboardHref} title={`Go to ${authUser.label} Dashboard`}>
            <UserCircle2 className="text-primary size-4" />
            <span className="max-w-32 truncate">{authUser.label}</span>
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
      </div>
    );
  }

  return (
    <div className="hidden items-center gap-2 sm:flex">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/super-admin/login">
          <ShieldCheck className="mr-1.5 size-4" />
          Super Admin
        </Link>
      </Button>
      <Button size="sm" asChild>
        <Link href="/onboarding">
          <LogIn className="mr-1.5 size-4" />
          Buyer Login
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
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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
        <div className="bg-background/95 border-border absolute inset-x-0 top-full z-50 border-b px-4 py-4 shadow-xl backdrop-blur-xl">
          <nav className="flex flex-col gap-1 text-sm font-medium">
            {[
              { href: "#how-it-works", label: "How It Works" },
              { href: "#features", label: "Features" },
              { href: "#roles", label: "Portals" },
              { href: "#plans", label: "Pricing" },
              { href: "#schools", label: "Schools" },
              { href: "#faq", label: "FAQ" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="hover:bg-muted rounded-lg px-3 py-2 transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 grid grid-cols-1 gap-2 border-t pt-3 sm:grid-cols-2">
            {authUser ? (
              <>
                <Button variant="outline" size="sm" asChild>
                  <Link
                    href={authUser.dashboardHref}
                    onClick={() => setOpen(false)}
                  >
                    <UserCircle2 className="mr-1.5 size-4" />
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
                    <ShieldCheck className="mr-1.5 size-4" />
                    Super Admin
                  </Link>
                </Button>
                <Button size="sm" asChild>
                  <Link href="/onboarding" onClick={() => setOpen(false)}>
                    <LogIn className="mr-1.5 size-4" />
                    Buyer Login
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

export function InteractivePricingSection() {
  const [cycle, setCycle] = useState<BillingCycleKey>("MONTHLY");

  return (
    <section id="plans" className="bg-muted/35 relative border-y py-24">
      <div className="mx-auto max-w-7xl px-4">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="outline" className="bg-background mb-3">
            <Sparkles className="mr-1.5 size-3.5 text-emerald-600" />
            Transparent Packages
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
            Simple Pricing for Every School Size
          </h2>
          <p className="text-muted-foreground mt-3 text-sm md:text-base">
            Sign in to choose your preferred package. Once submitted, the Super
            Admin reviews and activates your dedicated school portal.
          </p>

          <div className="bg-background mt-7 inline-flex items-center rounded-full border p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setCycle("MONTHLY")}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                cycle === "MONTHLY"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setCycle("YEARLY")}
              className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                cycle === "YEARLY"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Yearly Billing
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                2 Months Free
              </span>
            </button>
          </div>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {SAAS_PACKAGES.map((p) => {
            const price = cycle === "YEARLY" ? p.yearlyPrice : p.monthlyPrice;
            return (
              <Card
                key={p.tier}
                className={`relative flex flex-col justify-between overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-xl ${
                  p.popular
                    ? "border-primary ring-primary/15 bg-card shadow-lg ring-2"
                    : "bg-card/90"
                }`}
              >
                {p.popular && (
                  <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-sky-500 to-indigo-500" />
                )}
                <div>
                  <CardHeader className="pb-4">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-lg">{p.name}</CardTitle>
                      <Badge variant={p.popular ? "default" : "secondary"}>
                        {p.badge}
                      </Badge>
                    </div>
                    <div className="pt-4">
                      <span className="text-3xl font-bold tracking-tight">
                        ৳{price.toLocaleString()}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        /{cycle === "YEARLY" ? "year" : "month"}
                      </span>
                    </div>
                    <p className="text-muted-foreground pt-1.5 text-xs">
                      {p.tagline}
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-2.5 border-t pt-5">
                    {p.features.map((feat) => (
                      <div key={feat} className="flex items-start gap-2 text-sm">
                        <div className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          <Check className="size-3" />
                        </div>
                        <span>{feat}</span>
                      </div>
                    ))}
                  </CardContent>
                </div>
                <div className="p-6 pt-3">
                  <Button
                    asChild
                    className="w-full"
                    variant={p.popular ? "default" : "outline"}
                  >
                    <Link href={`/onboarding?plan=${p.tier}&billing=${cycle}`}>
                      Sign In &amp; Select
                      <ArrowRight className="ml-1.5 size-4" />
                    </Link>
                  </Button>
                </div>
              </Card>
            );
          })}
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

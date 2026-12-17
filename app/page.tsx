import Link from "next/link";

import {
  GraduationCap,
  ClipboardCheck,
  LogIn,
  Search,
  ArrowRight,
  ShieldCheck,
  Wallet,
  Sparkles,
  Bell,
  Globe,
  CheckCircle2,
  Lock,
  Layers,
  Building2,
  Users,
  Award,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { getLandingAuthUser } from "@/lib/saas-auth";
import {
  getCustomPricingConfig,
  getPublicSaasPackages,
} from "@/lib/saas-packages";
import { SaasNavbar } from "@/components/saas-navbar";
import { SaasFooter } from "@/components/saas-footer";
import {
  InteractiveFaqSection,
  InteractivePricingSection,
  InteractiveRoleShowcase,
  InteractiveSchoolsDirectory,
} from "@/components/landing-interactive";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "SUPA Campus - Multi-Tenant SaaS School Management System",
  description:
    "Full-stack, multi-tenant SaaS School Management System built with Next.js 16, React 19, and Tailwind CSS v4",
};

const features = [
  {
    icon: ClipboardCheck,
    tag: "Daily Ops",
    title: "Real-Time Attendance",
    desc: "Teachers mark daily class attendance in seconds with instant summaries for headteachers and parents.",
  },
  {
    icon: Award,
    tag: "Academics",
    title: "Automated Exam & GPA",
    desc: "Publish marksheets with automatic GPA grading, merit ranking, and school-isolated public result lookup.",
  },
  {
    icon: Wallet,
    tag: "Finance",
    title: "Fee & Invoice Management",
    desc: "Track tuition, collect payments, issue instant receipts, and monitor dues across every class.",
  },
  {
    icon: Bell,
    tag: "Comms",
    title: "Notice Board & Alerts",
    desc: "Broadcast campus-wide announcements and class notices directly to teachers, students, and parents.",
  },
  {
    icon: Layers,
    tag: "Isolation",
    title: "Multi-Tenant Security",
    desc: "Strict school-level data isolation with dedicated Admin, Headteacher, Teacher, Student, and Parent portals.",
  },
  {
    icon: Globe,
    tag: "Branding",
    title: "Dedicated School Website",
    desc: "Every approved school gets a custom /school-slug public portal for admissions, notices, and results.",
  },
];

export default async function SaaSHomePage() {
  const [authUser, packages, customPricing, schools, totalSchools, totalStudents, totalTeachers] =
    await Promise.all([
      getLandingAuthUser(),
      getPublicSaasPackages(),
      getCustomPricingConfig(),
      prisma.school
        .findMany({
          where: { isPublicListed: true, status: { in: ["TRIAL", "ACTIVE"] } },
          orderBy: { createdAt: "desc" },
          take: 24,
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
      prisma.school
        .count({ where: { status: { in: ["TRIAL", "ACTIVE"] } } })
        .catch(() => 0),
      prisma.student.count({ where: { deletedAt: null } }).catch(() => 0),
      prisma.user
        .count({
          where: {
            deletedAt: null,
            role: { in: ["ADMIN", "HEADTEACHER", "TEACHER"] },
          },
        })
        .catch(() => 0),
    ]);

  return (
    <div className="flex min-h-screen flex-col">
      <SaasNavbar authUser={authUser} />

      {/* Hero Section: One bold statement, not generic split */}
      <section
        className="relative overflow-hidden bg-slate-950 py-16 md:py-24 text-white"
      >
        {/* Radial background blobs for depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <div
            className="absolute -bottom-16 -right-16 size-80 opacity-25 blur-3xl bg-amber-500/30 rounded-full"
          />
          <div
            className="absolute -top-16 -left-16 size-72 opacity-25 blur-3xl bg-teal-500/30 rounded-full"
          />
        </div>

        <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 lg:grid-cols-12">
          {/* LEFT: Hero Copy */}
          <div className="min-w-0 space-y-5 lg:col-span-6">
            <Badge
              variant="outline"
              className="bg-amber-400/10 text-amber-300 border-amber-400/30 px-3 py-1.5 text-left backdrop-blur-sm"
            >
              <Sparkles className="mr-1.5 size-3.5 shrink-0 text-amber-400" />
              Multi-Tenant Cloud Platform for Schools &amp; Colleges
            </Badge>

            <h1 className="text-3xl leading-[1.2] font-extrabold tracking-tight text-white sm:text-4xl md:text-5xl lg:text-6xl">
              Manage Every Campus Operation
              <span className="block text-amber-400">
                One Cloud Platform
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-300 md:text-lg">
              Sign in, choose your package, and launch a dedicated school portal
              with Admin, Headteacher, Teacher, Student, and Parent dashboards —
              reviewed and approved by your Platform Super Admin.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                size="lg"
                className="bg-amber-400 font-semibold text-slate-950 hover:bg-amber-300 transition-colors"
                asChild
              >
                <a href="#plans">
                  Choose a Package
                  <ArrowRight className="ml-2 size-4" />
                </a>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                asChild
              >
                <Link href="/onboarding?next=/">
                  <LogIn className="mr-2 size-4 text-amber-400" />
                  Buyer Login
                </Link>
              </Button>
              <Button
                size="lg"
                variant="ghost"
                className="text-slate-200 hover:bg-white/10 hover:text-white"
                asChild
              >
                <Link href="/super-admin/login">
                  <ShieldCheck className="mr-2 size-4 text-amber-400" />
                  Super Admin
                </Link>
              </Button>
            </div>

            {/* School Stats */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-amber-400">
                  <Building2 className="size-4" />
                </div>
                <div>
                  <p className="text-2xl font-bold leading-none text-white">{totalSchools.toLocaleString()}</p>
                  <p className="mt-1 text-xs text-slate-300">Approved Schools</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-400/15 text-teal-400">
                  <Users className="size-4" />
                </div>
                <div>
                  <p className="text-2xl font-bold leading-none text-white">{totalStudents?.toLocaleString() || "10K+"}</p>
                  <p className="mt-1 text-xs text-slate-300">Active Students</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-amber-400">
                  <GraduationCap className="size-4" />
                </div>
                <div>
                  <p className="text-2xl font-bold leading-none text-white">{totalTeachers?.toLocaleString() || "500+"}</p>
                  <p className="mt-1 text-xs text-slate-300">Teachers &amp; Admins</p>
                </div>
              </div>
            </div>
          </div>
          {/* RIGHT: Launchpad Cards - distinctive, not identical */}
          <div className="space-y-4 lg:col-span-6">
            {/* Two Access Cards: Buyer & Super Admin */}
            <div className="grid gap-4 sm:grid-cols-2">
              <Link
                href="/onboarding"
                className="group rounded-xl border border-amber-400/30 bg-slate-900/90 p-5 transition-all hover:-translate-y-0.5 hover:border-amber-400/60"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-400">
                    <Building2 className="size-5" />
                  </div>
                  <ArrowRight className="size-4 text-amber-400 transition-transform group-hover:translate-x-0.5" />
                </div>
                <p className="text-sm font-semibold text-white">
                  Purchase School Portal
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  Sign in as a school buyer, choose your package, and claim your
                  custom <span className="font-mono text-amber-300">/school-slug</span>.
                </p>
              </Link>

              <Link
                href="/super-admin/login"
                className="group rounded-xl border border-teal-400/30 bg-slate-900/90 p-5 transition-all hover:-translate-y-0.5 hover:border-teal-400/60"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-teal-400/15 text-teal-400">
                    <ShieldCheck className="size-5" />
                  </div>
                  <ArrowRight className="size-4 text-teal-400 transition-transform group-hover:translate-x-0.5" />
                </div>
                <p className="text-sm font-semibold text-white">
                  Super Admin Console
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  Review school applications, approve packages, and manage
                  active campus quotas.
                </p>
              </Link>
            </div>

            {/* Platform Architecture Snapshot */}
            <div
              className="rounded-xl border border-white/15 bg-slate-900/80 p-5 shadow-lg backdrop-blur"
            >
              <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-xs font-semibold tracking-wide text-slate-300 uppercase">
                  Included in Every Approved Campus
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {[

                  {
                    icon: Globe,
                    title: "Dedicated Root URL",
                    desc: "Branded site at /your-school",
                  },
                  {
                    icon: ClipboardCheck,
                    title: "Attendance & Exams",
                    desc: "GPA marksheets & merit rank",
                  },
                  {
                    icon: Wallet,
                    title: "Fee Billing & Receipts",
                    desc: "Automated invoice tracking",
                  },
                  {
                    icon: Search,
                    title: "Public Result Lookup",
                    desc: "Guardian-verified portal",
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-lg border border-white/10 bg-white/5 p-3"
                  >
                    <div
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-amber-400"
                    >
                      <item.icon className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white">{item.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-300">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Highlights Strip */}
      <section
        className="bg-slate-50 border-y border-slate-200 py-5"
      >
        <div className="mx-auto grid max-w-7xl gap-3 px-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Lock, text: "Row-Level School Isolation" },
            { icon: ShieldCheck, text: "5 Dedicated Role Portals" },
            { icon: Award, text: "Automated GPA & Merit Rank" },
            { icon: Globe, text: "Dedicated /school-slug Website" },
          ].map((h) => (
            <div
              key={h.text}
              className="flex items-center justify-center gap-2.5 py-1 text-xs font-medium md:text-sm text-slate-800"
            >
              <h.icon className="size-4 text-amber-600 shrink-0" />
              <span>{h.text}</span>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works - with genuine 3-step progression */}
      <section
        id="how-it-works"
        className="bg-white border-b border-slate-200 py-20"
      >
        <div className="mx-auto max-w-7xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <Badge
              variant="outline"
              className="bg-slate-50 border-slate-300 text-slate-900 mb-3"
            >
              Onboarding Flow
            </Badge>
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 md:text-4xl">
              From Sign-Up to Live Campus in 3 Steps
            </h2>
            <p className="text-slate-600 mt-2 text-sm md:text-base">
              Verified onboarding ensures every school tenant is securely
              configured and approved.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {[

              {
                num: "01",
                icon: Lock,
                title: "Mandatory Sign-In",
                desc: "Create your buyer account or sign in using Google OAuth or Email & Password before selecting a plan.",
              },
              {
                num: "02",
                icon: Wallet,
                title: "Choose Package & Apply",
                desc: "Pick Free Trial, Starter, Pro, or Enterprise (Monthly or Yearly), choose your /school-slug URL, and submit.",
              },
              {
                num: "03",
                icon: CheckCircle2,
                title: "Super Admin Approval",
                desc: "Platform Super Admin reviews your application and activates your school dashboard & public portal instantly.",
              },
            ].map((s) => (
              <Card
                key={s.num}
                className="bg-slate-50/70 border-slate-200 relative overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
              >
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-900/5 to-transparent"
                />
                <CardContent className="pt-8">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="bg-slate-900 text-amber-400 flex size-10 items-center justify-center rounded-xl">
                      <s.icon className="size-5" />
                    </div>
                    <span className="text-slate-300 font-mono text-4xl font-bold">
                      {s.num}
                    </span>
                  </div>
                  <h3 className="font-semibold text-lg text-slate-900">{s.title}</h3>
                  <p className="text-slate-600 mt-2 text-sm leading-relaxed">
                    {s.desc}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Features Bento Grid */}
      <section
        id="features"
        className="bg-slate-50 py-24"
      >
        <div className="mx-auto max-w-7xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <Badge
              variant="outline"
              className="bg-white border-slate-300 text-slate-900 mb-3"
            >
              Platform Capabilities
            </Badge>
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 md:text-4xl">
              Everything Required to Digitize Academic Operations
            </h2>
            <p className="text-slate-600 mt-3 text-sm md:text-base">
              Engineered specifically for schools, madrasahs, and colleges with
              strict tenant data boundaries.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {features.map((f) => (
              <Card
                key={f.title}
                className="group bg-white border-slate-200 transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
              >
                <CardContent className="pt-6">
                  <div className="mb-4 flex items-center justify-between">
                    <div
                      className="bg-slate-900/10 text-slate-900 group-hover:bg-slate-900 group-hover:text-amber-400 flex size-10 items-center justify-center rounded-xl transition-colors"
                    >
                      <f.icon className="size-5" />
                    </div>
                    <Badge
                      variant="secondary"
                      className="bg-amber-100 text-amber-800 text-[10px] font-semibold"
                    >
                      {f.tag}
                    </Badge>
                  </div>
                  <h3 className="font-semibold text-lg text-slate-900">{f.title}</h3>
                  <p className="text-slate-600 mt-2 text-sm leading-relaxed">
                    {f.desc}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive 5-Role Showcase - NOT numbered markers unless sequential */}
      <InteractiveRoleShowcase />

      {/* Interactive Monthly/Yearly Pricing */}
      <InteractivePricingSection
        activePlanTier={authUser?.activePlanTier}
        packages={packages}
        customPricing={customPricing}
      />

      {/* Searchable Approved Schools Directory */}
      <InteractiveSchoolsDirectory schools={schools} />

      {/* FAQ */}
      <InteractiveFaqSection />

      {/* Pre-Footer Call To Action */}
      <section
        className="relative overflow-hidden bg-slate-950 py-14 text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 size-96 bg-amber-500/10 blur-3xl rounded-full"
        />
        <div
          className="relative mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 text-center md:flex-row md:text-left text-white"
        >
          <div>
            <h2 className="text-2xl font-bold md:text-3xl">
              Ready to Launch Your School Portal?
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Sign in, choose your package, and submit your campus request for
              Super Admin approval.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Button
              size="lg"
              className="bg-amber-400 font-semibold text-slate-950 hover:bg-amber-300 transition-colors"
              asChild
            >
              <Link href="/onboarding">
                Get Started Now
                <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-white/25 bg-white/5 text-white hover:bg-white/10 hover:text-white"
              asChild
            >
              <Link href="/super-admin/login">Super Admin Login</Link>
            </Button>
          </div>
        </div>
      </section>

      <SaasFooter />
    </div>
  );
}
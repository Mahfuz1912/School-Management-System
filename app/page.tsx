import Link from "next/link";
import {
  GraduationCap,
  ClipboardCheck,
  BookOpen,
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
import { getDashboardPath, getSession } from "@/lib/auth";
import {
  InteractiveFaqSection,
  InteractivePricingSection,
  InteractiveRoleShowcase,
  InteractiveSchoolsDirectory,
  LandingAuthControls,
  type LandingAuthUser,
  MobileLandingNav,
} from "@/components/landing-interactive";

export const dynamic = "force-dynamic";

const features = [
  {
    icon: Layers,
    tag: "Isolation",
    title: "True Multi-Tenant Isolation",
    desc: "Each school gets an isolated workspace, unique student ID sequences, custom grading scales, and its own /school-slug website.",
  },
  {
    icon: ClipboardCheck,
    tag: "Tracking",
    title: "Attendance & Audit Logs",
    desc: "Daily student attendance, teacher self check-in, monthly rates, and full change audit logs for accountability.",
  },
  {
    icon: BookOpen,
    tag: "Academics",
    title: "Exam & Marksheet Engine",
    desc: "Publish-controlled exams, custom GPA/CGPA rules, automated merit ranking, and official printable marksheets.",
  },
  {
    icon: Wallet,
    tag: "Finance",
    title: "Fee Invoicing & Receipts",
    desc: "Create single or class-wide invoices, track paid vs. pending dues, and issue instant printable payment receipts.",
  },
  {
    icon: Bell,
    tag: "Comms",
    title: "Role-Targeted Notice Board",
    desc: "Publish announcements specifically for All Users, Staff, Teachers, Students, or Parents with sender attribution.",
  },
  {
    icon: Globe,
    tag: "Public Web",
    title: "Public Portal & Result Lookup",
    desc: "Every approved school includes a branded public portal, image carousel, and verified guardian result lookup.",
  },
];

const steps = [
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
];

const highlights = [
  { icon: Lock, text: "Row-Level School Isolation" },
  { icon: ShieldCheck, text: "5 Dedicated Role Portals" },
  { icon: Award, text: "Automated GPA & Merit Rank" },
  { icon: Globe, text: "Dedicated /school-slug Website" },
];

export default async function SaaSHomePage() {
  const [session, schools, totalSchools, totalStudents, totalTeachers] =
    await Promise.all([
      getSession(),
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

  let authUser: LandingAuthUser | null = null;
  if (session) {
    if (session.role === "ADMIN") {
      authUser = {
        label: "Buyer Account",
        role: session.role,
        dashboardHref: "/account",
      };
    } else {
      authUser = {
        label:
          session.role === "SUPER_ADMIN"
            ? "Super Admin"
            : session.role.charAt(0) + session.role.slice(1).toLowerCase(),
        role: session.role,
        dashboardHref: getDashboardPath(session.role),
      };
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Sticky Navbar */}
      <header className="bg-background/85 border-border sticky top-0 z-50 border-b backdrop-blur-xl">
        <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:gap-4">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <div className="bg-primary text-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-xl shadow-xs">
              <GraduationCap className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm leading-tight font-bold tracking-tight">
                SUPA Campus
              </p>
              <p className="text-muted-foreground hidden truncate text-[11px] leading-tight sm:block">
                School Management SaaS
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium lg:flex">
            <a
              href="#how-it-works"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              How It Works
            </a>
            <a
              href="#features"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              Features
            </a>
            <a
              href="#roles"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              Portals
            </a>
            <a
              href="#plans"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              Pricing
            </a>
            <a
              href="#schools"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              Schools
            </a>
            <a
              href="#faq"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              FAQ
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <LandingAuthControls authUser={authUser} />
            <MobileLandingNav authUser={authUser} />
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-950 py-14 text-white md:py-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.22),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(16,185,129,0.18),_transparent_55%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:36px_36px]"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 lg:grid-cols-12 lg:gap-12">
          {/* Left Copy */}
          <div className="min-w-0 space-y-6 lg:col-span-6">
            <Badge
              variant="secondary"
              className="max-w-full whitespace-normal border-white/15 bg-white/10 px-3 py-1 text-left text-slate-100 backdrop-blur-sm"
            >
              <Sparkles className="mr-1.5 size-3.5 shrink-0 text-emerald-400" />
              Multi-Tenant Cloud Platform for Schools &amp; Colleges
            </Badge>

            <h1 className="text-3xl leading-[1.12] font-bold tracking-tight sm:text-4xl md:text-5xl lg:text-6xl">
              Run Every Campus Operation From{" "}
              <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-400 bg-clip-text text-transparent">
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
                className="bg-emerald-500 font-semibold text-slate-950 hover:bg-emerald-400"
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
                className="border-white/20 bg-white/5 text-white hover:bg-white/15 hover:text-white"
                asChild
              >
                <Link href="/onboarding">
                  <LogIn className="mr-2 size-4 text-sky-400" />
                  Buyer Login
                </Link>
              </Button>
              <Button
                size="lg"
                variant="ghost"
                className="text-slate-300 hover:bg-white/10 hover:text-white"
                asChild
              >
                <Link href="/super-admin/login">
                  <ShieldCheck className="mr-2 size-4 text-emerald-400" />
                  Super Admin
                </Link>
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-6 sm:grid-cols-3">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                  <Building2 className="size-4 text-emerald-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold leading-none md:text-3xl">
                    {totalSchools}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Approved Schools</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                  <Users className="size-4 text-sky-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold leading-none md:text-3xl">
                    {totalStudents.toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Active Students</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                  <GraduationCap className="size-4 text-amber-300" />
                </div>
                <div>
                  <p className="text-2xl font-bold leading-none md:text-3xl">
                    {totalTeachers.toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Teachers &amp; Admins
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Interactive Launchpad Cards */}
          <div className="min-w-0 space-y-4 lg:col-span-6">
            {/* Two Access Cards: Buyer & Super Admin */}
            <div className="grid gap-4 sm:grid-cols-2">
              <Link
                href="/onboarding"
                className="group rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-emerald-500/15 via-slate-900/80 to-slate-900/90 p-5 transition-all hover:-translate-y-0.5 hover:border-emerald-400/50"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                    <Building2 className="size-5" />
                  </div>
                  <ArrowRight className="size-4 text-emerald-300 transition-transform group-hover:translate-x-0.5" />
                </div>
                <p className="text-sm font-semibold text-white">
                  Purchase School Portal
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  Sign in as a school buyer, choose your package, and claim your
                  custom <span className="font-mono text-emerald-300">/school-slug</span>.
                </p>
              </Link>

              <Link
                href="/super-admin/login"
                className="group rounded-2xl border border-sky-400/25 bg-gradient-to-br from-sky-500/15 via-slate-900/80 to-slate-900/90 p-5 transition-all hover:-translate-y-0.5 hover:border-sky-400/50"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
                    <ShieldCheck className="size-5" />
                  </div>
                  <ArrowRight className="size-4 text-sky-300 transition-transform group-hover:translate-x-0.5" />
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
            <div className="rounded-2xl border border-white/15 bg-slate-900/85 p-5 shadow-2xl backdrop-blur-xl">
              <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-xs font-semibold tracking-wide text-slate-200 uppercase">
                  Included in Every Approved Campus
                </span>
                <Badge className="bg-emerald-500/20 text-[10px] text-emerald-300">
                  INSTANT DEPLOY
                </Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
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
                    className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3"
                  >
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-emerald-300">
                      <item.icon className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Highlights Strip */}
      <section className="bg-background border-b py-5">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 md:grid-cols-4">
          {highlights.map((h) => (
            <div
              key={h.text}
              className="flex items-center justify-center gap-2.5 py-1 text-xs font-medium md:text-sm"
            >
              <h.icon className="text-primary size-4 shrink-0" />
              <span className="text-muted-foreground">{h.text}</span>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-muted/35 border-b py-20">
        <div className="mx-auto max-w-7xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="outline" className="bg-background mb-3">
              Onboarding Flow
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
              From Sign-Up to Live Campus in 3 Steps
            </h2>
            <p className="text-muted-foreground mt-2 text-sm md:text-base">
              Verified onboarding ensures every school tenant is securely
              configured and approved.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((s) => (
              <Card
                key={s.num}
                className="bg-card relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="from-primary/60 to-primary/10 h-1 w-full bg-gradient-to-r" />
                <CardContent className="pt-6">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="bg-primary/10 text-primary flex size-11 items-center justify-center rounded-xl">
                      <s.icon className="size-5" />
                    </div>
                    <span className="text-muted-foreground/30 font-mono text-3xl font-bold">
                      {s.num}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold">{s.title}</h3>
                  <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                    {s.desc}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Features Bento Grid */}
      <section id="features" className="bg-background py-24">
        <div className="mx-auto max-w-7xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="outline" className="mb-3">
              Platform Capabilities
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
              Everything Required to Digitize Academic Operations
            </h2>
            <p className="text-muted-foreground mt-3 text-sm md:text-base">
              Engineered specifically for schools, madrasahs, and colleges with
              strict tenant data boundaries.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <Card
                key={f.title}
                className="group transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <CardContent className="pt-6">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground flex size-11 items-center justify-center rounded-xl transition-colors">
                      <f.icon className="size-5" />
                    </div>
                    <Badge variant="secondary" className="text-[11px]">
                      {f.tag}
                    </Badge>
                  </div>
                  <h3 className="font-semibold">{f.title}</h3>
                  <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                    {f.desc}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive 5-Role Showcase */}
      <InteractiveRoleShowcase />

      {/* Interactive Monthly/Yearly Pricing */}
      <InteractivePricingSection />

      {/* Searchable Approved Schools Directory */}
      <InteractiveSchoolsDirectory schools={schools} />

      {/* FAQ */}
      <InteractiveFaqSection />

      {/* Pre-Footer Call To Action */}
      <section className="relative overflow-hidden bg-slate-950 py-16 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(16,185,129,0.18),_transparent_65%)]"
        />
        <div className="relative mx-auto flex max-w-5xl flex-col items-center justify-between gap-6 px-4 text-center md:flex-row md:text-left">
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
              className="bg-emerald-500 font-semibold text-slate-950 hover:bg-emerald-400"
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
              className="border-white/25 bg-white/5 text-white hover:bg-white/15 hover:text-white"
              asChild
            >
              <Link href="/super-admin/login">Super Admin Login</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Professional Footer */}
      <footer className="bg-background border-t">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-lg">
                <GraduationCap className="size-4" />
              </div>
              <span className="font-bold">SUPA Campus</span>
            </div>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Multi-tenant Cloud School Management System empowering schools,
              teachers, students, and guardians.
            </p>
          </div>

          <div>
            <h4 className="mb-3 text-sm font-semibold">Platform</h4>
            <ul className="text-muted-foreground space-y-2 text-xs">
              <li>
                <a href="#how-it-works" className="hover:text-foreground">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-foreground">
                  Features
                </a>
              </li>
              <li>
                <a href="#plans" className="hover:text-foreground">
                  Pricing &amp; Packages
                </a>
              </li>
              <li>
                <a href="#schools" className="hover:text-foreground">
                  Schools Directory
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-sm font-semibold">Portals</h4>
            <ul className="text-muted-foreground space-y-2 text-xs">
              <li>
                <Link href="/onboarding" className="hover:text-foreground">
                  Buy Package / Register School
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-foreground">
                  School Portal Login
                </Link>
              </li>
              <li>
                <Link href="/result-lookup" className="hover:text-foreground">
                  Public Result Lookup
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-sm font-semibold">Administration</h4>
            <ul className="text-muted-foreground space-y-2 text-xs">
              <li>
                <Link
                  href="/super-admin/login"
                  className="text-primary inline-flex items-center gap-1.5 font-medium hover:underline"
                >
                  <ShieldCheck className="size-3.5" />
                  Super Admin Login
                </Link>
              </li>
              <li>
                <Link
                  href="/super-admin/dashboard"
                  className="hover:text-foreground"
                >
                  Super Admin Console
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t py-5 text-center">
          <p className="text-muted-foreground text-xs">
            &copy; {new Date().getFullYear()} SUPA Campus SaaS. All rights
            reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  GraduationCap,
  ClipboardCheck,
  BookOpen,
  Users,
  LogIn,
  Search,
  Phone,
  Mail,
  Globe,
  MapPin,
  ArrowRight,
  Calendar,
  Shield,
  Bell,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import HomeCarousel from "@/components/home-carousel";
import { prisma } from "@/lib/db";
import { isReservedSlug, isSchoolAccessible } from "@/lib/tenant";
import { SchoolPackageExpired } from "@/components/school-package-expired";

export const revalidate = 60;

const features = [
  {
    icon: ClipboardCheck,
    title: "Smart Attendance",
    desc: "Digital attendance tracking for students and teachers with real-time reporting.",
  },
  {
    icon: BookOpen,
    title: "Exam & Results",
    desc: "Comprehensive exam management with detailed result analysis and reports.",
  },
  {
    icon: GraduationCap,
    title: "Academic Planning",
    desc: "Class routines, subject assignments, and academic calendar management.",
  },
  {
    icon: Users,
    title: "Multi-Role Access",
    desc: "Dedicated dashboards for Admin, Headteacher, Teacher, Student, and Parents.",
  },
];

const roles = [
  { icon: Shield, label: "Admin", desc: "Full school control" },
  { icon: GraduationCap, label: "Headteacher", desc: "Academic oversight" },
  { icon: BookOpen, label: "Teacher", desc: "Class management" },
  { icon: Users, label: "Student & Parent", desc: "Progress portals" },
];

export default async function SchoolPublicPortalPage({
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
    select: {
      id: true,
      slug: true,
      name: true,
      eiin: true,
      address: true,
      logoUrl: true,
      phone: true,
      email: true,
      website: true,
      principalName: true,
      motto: true,
      establishedYear: true,
      status: true,
      trialEndsAt: true,
      approvedAt: true,
      billingCycle: true,
    },
  });

  if (!school) {
    notFound();
  }

  const access = isSchoolAccessible(school);
  if (!access.ok) {
    if (access.expired) {
      return (
        <SchoolPackageExpired
          schoolName={school.name}
          slug={school.slug}
          reason={access.reason}
        />
      );
    }
    notFound();
  }

  const [slides, notices] = await Promise.all([
    prisma.carouselSlide.findMany({
      where: { schoolId: school.id },
      orderBy: { order: "asc" },
      select: { id: true, imageUrl: true, title: true, paragraph: true },
    }),
    prisma.notice.findMany({
      where: { schoolId: school.id, targetRole: "ALL" },
      orderBy: { createdAt: "desc" },
      take: 4,
      select: { id: true, title: true, body: true, createdAt: true },
    }),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Header */}
      <header className="bg-background/80 border-border sticky top-0 z-50 border-b backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Link href={`/${school.slug}`} className="flex items-center gap-3">
            {school.logoUrl ? (
              <Image
                src={school.logoUrl}
                alt={school.name}
                width={40}
                height={40}
                className="size-10 rounded-xl object-cover"
              />
            ) : (
              <div className="bg-primary/10 flex size-10 items-center justify-center rounded-xl">
                <GraduationCap className="text-primary size-5" />
              </div>
            )}
            <div>
              <p className="text-sm leading-tight font-bold">{school.name}</p>
              <p className="text-muted-foreground text-xs leading-tight">
                EIIN: {school.eiin}
              </p>
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/${school.slug}/result-lookup`}>
                <Search className="mr-1 size-4" />
                Results
              </Link>
            </Button>
            <Button size="sm" asChild>
              <Link href={`/${school.slug}/login`}>
                <LogIn className="mr-1 size-4" />
                Login
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gray-900">
        {slides.length > 0 ? (
          <HomeCarousel slides={slides} />
        ) : (
          <div className="flex h-[75vh] min-h-[440px] items-center bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
            <div className="mx-auto w-full max-w-7xl px-6 md:px-12">
              <div className="max-w-2xl">
                <Badge
                  variant="secondary"
                  className="mb-6 border-white/20 bg-white/10 text-white backdrop-blur-sm"
                >
                  Welcome to {school.name}
                </Badge>
                <h1 className="text-4xl font-bold text-white md:text-6xl md:leading-tight">
                  {school.name}
                </h1>
                {school.motto && (
                  <p className="mt-4 text-lg text-gray-300 italic">
                    &ldquo;{school.motto}&rdquo;
                  </p>
                )}
                <p className="mt-3 text-sm text-gray-400">{school.address}</p>
                {school.principalName && (
                  <p className="mt-2 text-xs text-gray-400">
                    Principal: {school.principalName}
                  </p>
                )}
                <div className="mt-8 flex flex-wrap gap-3">
                  <Button asChild>
                    <Link href={`/${school.slug}/login`}>
                      Portal Login
                      <ArrowRight className="ml-2 size-4" />
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    className="border-white/20 bg-white/5 text-white hover:bg-white/10"
                    asChild
                  >
                    <Link href={`/${school.slug}/result-lookup`}>
                      <Search className="mr-2 size-4" />
                      Check Results
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Public Notices (if any) */}
      {notices.length > 0 && (
        <section className="bg-muted/30 border-b py-14">
          <div className="mx-auto max-w-7xl px-4">
            <div className="mb-6 flex items-center gap-2">
              <Bell className="text-primary size-5" />
              <h2 className="text-2xl font-bold">Public Notice Board</h2>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {notices.map((n) => (
                <Card key={n.id}>
                  <CardContent className="pt-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold">{n.title}</h3>
                      <span className="text-muted-foreground shrink-0 text-xs">
                        {new Date(n.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-muted-foreground mt-2 line-clamp-3 text-sm whitespace-pre-wrap">
                      {n.body}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Features */}
      <section className="bg-background py-16">
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div
                key={f.title}
                className="bg-card border-border rounded-2xl border p-6"
              >
                <div className="bg-primary/10 mb-4 flex size-11 items-center justify-center rounded-xl">
                  <f.icon className="text-primary size-5" />
                </div>
                <h3 className="font-semibold">{f.title}</h3>
                <p className="text-muted-foreground mt-2 text-sm">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roles & Contact */}
      <section className="bg-muted/40 py-16">
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid items-center gap-10 md:grid-cols-2">
            <div>
              <h2 className="text-3xl font-bold">
                Dedicated Portals for {school.name}
              </h2>
              <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
                Teachers, students, parents, and school leaders access real-time
                schedules, attendance, results, and fee receipts in one place.
              </p>
              <div className="mt-6 flex gap-3">
                <Button asChild>
                  <Link href={`/${school.slug}/login`}>
                    Sign In
                    <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href={`/${school.slug}/result-lookup`}>
                    Result Lookup
                  </Link>
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {roles.map((r) => (
                <div
                  key={r.label}
                  className="bg-card border-border flex items-center gap-3 rounded-xl border p-4"
                >
                  <div className="bg-primary/10 flex size-10 shrink-0 items-center justify-center rounded-lg">
                    <r.icon className="text-primary size-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{r.label}</p>
                    <p className="text-muted-foreground text-xs">{r.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="bg-card border-border rounded-2xl border p-6">
              <h3 className="mb-4 text-base font-semibold">School Details</h3>
              <dl className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <BookOpen className="text-primary size-4" />
                  <span>EIIN: {school.eiin}</span>
                </div>
                {school.principalName && (
                  <div className="flex items-center gap-2">
                    <GraduationCap className="text-primary size-4" />
                    <span>Principal: {school.principalName}</span>
                  </div>
                )}
                {school.establishedYear && (
                  <div className="flex items-center gap-2">
                    <Calendar className="text-primary size-4" />
                    <span>Established: {school.establishedYear}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <MapPin className="text-primary size-4" />
                  <span>{school.address}</span>
                </div>
              </dl>
            </div>
            <div className="bg-card border-border rounded-2xl border p-6">
              <h3 className="mb-4 text-base font-semibold">Contact</h3>
              <dl className="space-y-3 text-sm">
                {school.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="text-primary size-4" />
                    <span>{school.phone}</span>
                  </div>
                )}
                {school.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="text-primary size-4" />
                    <span>{school.email}</span>
                  </div>
                )}
                {school.website && (
                  <div className="flex items-center gap-2">
                    <Globe className="text-primary size-4" />
                    <a
                      href={school.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      {school.website}
                    </a>
                  </div>
                )}
              </dl>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-muted/30 border-border mt-auto border-t">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs">
          <span className="text-muted-foreground">
            &copy; {new Date().getFullYear()} {school.name}. Powered by SUPA
            School SaaS.
          </span>
          <Link href="/" className="text-primary hover:underline">
            SUPA Platform Home
          </Link>
        </div>
      </footer>
    </div>
  );
}

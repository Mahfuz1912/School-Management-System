"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  GraduationCap,
  ClipboardCheck,
  BookOpen,
  Users,
  ChevronLeft,
  ChevronRight,
  LogIn,
  Search,
  Phone,
  Mail,
  Globe,
  MapPin,
  ArrowRight,
  Calendar,
  Shield,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface School {
  name: string;
  eiin: string;
  address: string;
  logoUrl: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  principalName: string | null;
  motto: string | null;
  establishedYear: number | null;
}

interface Slide {
  id: string;
  imageUrl: string;
  title: string;
  paragraph: string;
}

const features = [
  {
    icon: ClipboardCheck,
    title: "Smart Attendance",
    desc: "Digital attendance tracking for students and teachers with real-time reporting.",
    color: "from-emerald-500 to-teal-600",
    lightColor: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
  },
  {
    icon: BookOpen,
    title: "Exam & Results",
    desc: "Comprehensive exam management with detailed result analysis and reports.",
    color: "from-blue-500 to-indigo-600",
    lightColor: "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
  },
  {
    icon: GraduationCap,
    title: "Academic Planning",
    desc: "Class routines, subject assignments, and academic calendar management.",
    color: "from-purple-500 to-violet-600",
    lightColor: "bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400",
  },
  {
    icon: Users,
    title: "Multi-Role Access",
    desc: "Dedicated dashboards for Admin, Headteacher, Teacher, Student, and Parents.",
    color: "from-amber-500 to-orange-600",
    lightColor: "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
  },
];

const roles = [
  { icon: Shield, label: "Admin", desc: "Full school control" },
  { icon: GraduationCap, label: "Headteacher", desc: "Academic oversight" },
  { icon: BookOpen, label: "Teacher", desc: "Class management" },
  { icon: Users, label: "Student", desc: "Learning portal" },
];

export default function HomePage() {
  const [school, setSchool] = useState<School | null>(null);
  const [slides, setSlides] = useState<Slide[]>([]);
  const [current, setCurrent] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/public/school").then((r) => r.json()),
      fetch("/api/public/carousel").then((r) => r.json()),
    ])
      .then(([schoolData, carouselData]) => {
        if (schoolData?.name) setSchool(schoolData);
        if (Array.isArray(carouselData)) setSlides(carouselData);
      })
      .finally(() => setLoading(false));
  }, []);

  const next = useCallback(() => {
    if (slides.length === 0) return;
    setCurrent((c) => (c + 1) % slides.length);
  }, [slides.length]);

  const prev = useCallback(() => {
    if (slides.length === 0) return;
    setCurrent((c) => (c - 1 + slides.length) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(next, 5000);
    return () => clearInterval(timer);
  }, [next, slides.length]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <GraduationCap className="text-primary mx-auto mb-3 size-8 animate-pulse" />
          <p className="text-muted-foreground text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      {/* Header */}
      <header className="bg-background/80 border-border sticky top-0 z-50 border-b backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-3">
            {school?.logoUrl ? (
              <img
                src={school.logoUrl}
                alt={school.name}
                className="size-10 rounded-xl object-cover"
              />
            ) : (
              <div className="bg-primary/10 flex size-10 items-center justify-center rounded-xl">
                <GraduationCap className="text-primary size-5" />
              </div>
            )}
            <div>
              <p className="text-sm leading-tight font-bold">
                {school?.name || "School Name"}
              </p>
              {school?.eiin && (
                <p className="text-muted-foreground text-xs leading-tight">
                  EIIN: {school.eiin}
                </p>
              )}
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/result-lookup">
                <Search className="mr-1 size-4" />
                Results
              </Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/login">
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
          <>
            <div className="relative h-[85vh] min-h-[500px]">
              {slides.map((slide, i) => (
                <div
                  key={slide.id}
                  className={`absolute inset-0 transition-opacity duration-700 ${
                    i === current ? "opacity-100" : "opacity-0"
                  }`}
                >
                  <img
                    src={slide.imageUrl}
                    alt={slide.title}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/20" />
                  <div className="absolute inset-0 flex items-end">
                    <div className="mx-auto w-full max-w-7xl px-6 pb-16 md:px-12 md:pb-24">
                      <div className="max-w-2xl">
                        <Badge
                          variant="secondary"
                          className="mb-4 border-white/20 bg-white/10 text-white backdrop-blur-sm"
                        >
                          Welcome
                        </Badge>
                        <h2 className="text-3xl font-bold text-white md:text-5xl md:leading-tight">
                          {slide.title}
                        </h2>
                        <p className="mt-4 max-w-lg text-sm text-gray-300 md:text-base">
                          {slide.paragraph}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {/* Controls */}
            <button
              onClick={prev}
              className="bg-white/10 hover:bg-white/20 border-white/10 absolute top-1/2 left-4 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-white backdrop-blur-sm transition-all md:left-8"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              onClick={next}
              className="bg-white/10 hover:bg-white/20 border-white/10 absolute top-1/2 right-4 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-white backdrop-blur-sm transition-all md:right-8"
            >
              <ChevronRight className="size-5" />
            </button>
            {/* Dots */}
            <div className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 gap-2">
              {slides.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrent(i)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === current
                      ? "w-8 bg-white"
                      : "w-1.5 bg-white/40 hover:bg-white/60"
                  }`}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="flex h-[85vh] min-h-[500px] items-center bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
            <div className="mx-auto w-full max-w-7xl px-6 md:px-12">
              <div className="max-w-2xl">
                <Badge
                  variant="secondary"
                  className="mb-6 border-white/20 bg-white/10 text-white backdrop-blur-sm"
                >
                  Welcome to {school?.name || "Our School"}
                </Badge>
                <h1 className="text-4xl font-bold text-white md:text-6xl md:leading-tight">
                  {school?.name || "Welcome to Our School"}
                </h1>
                {school?.motto && (
                  <p className="mt-4 text-lg italic text-gray-300">
                    &ldquo;{school.motto}&rdquo;
                  </p>
                )}
                <p className="text-muted-foreground mt-3 text-sm text-gray-400">
                  {school?.address || "Excellence in Education"}
                </p>
                {school?.principalName && (
                  <p className="mt-2 text-xs text-gray-500">
                    Principal: {school.principalName}
                  </p>
                )}
                <div className="mt-8 flex gap-3">
                  <Button asChild>
                    <Link href="/login">
                      Get Started
                      <ArrowRight className="ml-2 size-4" />
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    className="border-white/20 bg-white/5 text-white hover:bg-white/10"
                    asChild
                  >
                    <Link href="/result-lookup">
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

      {/* Features */}
      <section className="bg-background py-20">
        <div className="mx-auto max-w-7xl px-4">
          <div className="text-center">
            <Badge variant="outline" className="mb-4">
              Features
            </Badge>
            <h2 className="text-3xl font-bold md:text-4xl">
              Why Choose Our Platform?
            </h2>
            <p className="text-muted-foreground mx-auto mt-3 max-w-xl text-sm">
              A complete school management solution designed to streamline
              administrative tasks and enhance learning outcomes.
            </p>
          </div>
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div
                key={f.title}
                className="group bg-card border-border relative overflow-hidden rounded-2xl border p-6 transition-all hover:-translate-y-1 hover:shadow-lg"
              >
                <div
                  className={`bg-primary/10 mb-4 flex size-12 items-center justify-center rounded-xl transition-transform group-hover:scale-110`}
                >
                  <f.icon className="text-primary size-6" />
                </div>
                <h3 className="font-semibold">{f.title}</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                  {f.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roles Banner */}
      <section className="bg-muted/40 py-16">
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid items-center gap-10 md:grid-cols-2">
            <div>
              <Badge variant="outline" className="mb-4">
                For Everyone
              </Badge>
              <h2 className="text-3xl font-bold md:text-4xl">
                A Portal for Every Role
              </h2>
              <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
                Whether you are an administrator, teacher, student, or parent —
                each role has a dedicated dashboard tailored to your needs.
              </p>
              <Button className="mt-6" asChild>
                <Link href="/login">
                  Sign In Now
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {roles.map((r) => {
                const Icon = r.icon;
                return (
                  <div
                    key={r.label}
                    className="bg-card border-border flex items-center gap-3 rounded-xl border p-4 transition-shadow hover:shadow-md"
                  >
                    <div className="bg-primary/10 flex size-10 shrink-0 items-center justify-center rounded-lg">
                      <Icon className="text-primary size-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{r.label}</p>
                      <p className="text-muted-foreground text-xs">{r.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* About / School Info */}
      <section className="bg-background py-20">
        <div className="mx-auto max-w-7xl px-4">
          <div className="text-center">
            <Badge variant="outline" className="mb-4">
              About Us
            </Badge>
            <h2 className="text-3xl font-bold md:text-4xl">
              {school?.name || "Our School"}
            </h2>
            {school?.motto && (
              <p className="text-muted-foreground mt-3 italic">
                &ldquo;{school.motto}&rdquo;
              </p>
            )}
          </div>

          <div className="mt-12 grid gap-8 md:grid-cols-2">
            {/* School Details */}
            <div className="bg-card border-border rounded-2xl border p-8">
              <h3 className="mb-6 text-lg font-semibold">School Information</h3>
              <dl className="space-y-4 text-sm">
                {school?.eiin && (
                  <div className="flex items-start gap-3">
                    <div className="bg-primary/10 mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg">
                      <BookOpen className="text-primary size-4" />
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs font-medium uppercase">
                        EIIN
                      </dt>
                      <dd className="mt-0.5 font-medium">{school.eiin}</dd>
                    </div>
                  </div>
                )}
                {school?.principalName && (
                  <div className="flex items-start gap-3">
                    <div className="bg-primary/10 mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg">
                      <GraduationCap className="text-primary size-4" />
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs font-medium uppercase">
                        Principal
                      </dt>
                      <dd className="mt-0.5 font-medium">
                        {school.principalName}
                      </dd>
                    </div>
                  </div>
                )}
                {school?.establishedYear && (
                  <div className="flex items-start gap-3">
                    <div className="bg-primary/10 mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg">
                      <Calendar className="text-primary size-4" />
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs font-medium uppercase">
                        Established
                      </dt>
                      <dd className="mt-0.5 font-medium">
                        {school.establishedYear}
                      </dd>
                    </div>
                  </div>
                )}
                {school?.address && (
                  <div className="flex items-start gap-3">
                    <div className="bg-primary/10 mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg">
                      <MapPin className="text-primary size-4" />
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs font-medium uppercase">
                        Address
                      </dt>
                      <dd className="mt-0.5 font-medium">{school.address}</dd>
                    </div>
                  </div>
                )}
              </dl>
            </div>

            {/* Contact Details */}
            <div className="bg-card border-border rounded-2xl border p-8">
              <h3 className="mb-6 text-lg font-semibold">Contact Us</h3>
              <dl className="space-y-4 text-sm">
                {school?.phone && (
                  <div className="flex items-start gap-3">
                    <div className="bg-primary/10 mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg">
                      <Phone className="text-primary size-4" />
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs font-medium uppercase">
                        Phone
                      </dt>
                      <dd className="mt-0.5 font-medium">{school.phone}</dd>
                    </div>
                  </div>
                )}
                {school?.email && (
                  <div className="flex items-start gap-3">
                    <div className="bg-primary/10 mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg">
                      <Mail className="text-primary size-4" />
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs font-medium uppercase">
                        Email
                      </dt>
                      <dd className="mt-0.5 font-medium">{school.email}</dd>
                    </div>
                  </div>
                )}
                {school?.website && (
                  <div className="flex items-start gap-3">
                    <div className="bg-primary/10 mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg">
                      <Globe className="text-primary size-4" />
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs font-medium uppercase">
                        Website
                      </dt>
                      <dd className="mt-0.5">
                        <a
                          href={school.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary font-medium hover:underline"
                        >
                          {school.website}
                        </a>
                      </dd>
                    </div>
                  </div>
                )}
                {!school?.phone && !school?.email && !school?.website && (
                  <p className="text-muted-foreground py-4 text-center text-sm">
                    Contact information not available yet.
                  </p>
                )}
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-muted/30 border-border mt-auto border-t">
        <div className="mx-auto max-w-7xl px-4 py-10">
          <div className="grid gap-8 md:grid-cols-3">
            {/* School Info */}
            <div>
              <div className="flex items-center gap-3">
                {school?.logoUrl ? (
                  <img
                    src={school.logoUrl}
                    alt={school.name}
                    className="size-9 rounded-xl object-cover"
                  />
                ) : (
                  <div className="bg-primary/10 flex size-9 items-center justify-center rounded-xl">
                    <GraduationCap className="text-primary size-5" />
                  </div>
                )}
                <span className="text-sm font-semibold">
                  {school?.name || "School Name"}
                </span>
              </div>
              {school?.motto && (
                <p className="text-muted-foreground mt-3 text-xs italic">
                  &ldquo;{school.motto}&rdquo;
                </p>
              )}
              {school?.address && (
                <p className="text-muted-foreground mt-2 flex items-start gap-1.5 text-xs">
                  <MapPin className="mt-0.5 size-3 shrink-0" />
                  {school.address}
                </p>
              )}
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="mb-4 text-sm font-semibold">Quick Links</h4>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link
                    href="/login"
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Login
                  </Link>
                </li>
                <li>
                  <Link
                    href="/result-lookup"
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Result Lookup
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact */}
            <div>
              <h4 className="mb-4 text-sm font-semibold">Contact</h4>
              <ul className="space-y-2.5 text-sm">
                {school?.phone && (
                  <li className="text-muted-foreground flex items-center gap-2">
                    <Phone className="size-3.5" />
                    {school.phone}
                  </li>
                )}
                {school?.email && (
                  <li className="text-muted-foreground flex items-center gap-2">
                    <Mail className="size-3.5" />
                    {school.email}
                  </li>
                )}
                {school?.website && (
                  <li className="text-muted-foreground flex items-center gap-2">
                    <Globe className="size-3.5" />
                    <a
                      href={school.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-foreground transition-colors"
                    >
                      {school.website}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="border-border mt-8 border-t pt-6 text-center">
            <p className="text-muted-foreground text-xs">
              &copy; {new Date().getFullYear()} {school?.name || "School Name"}.{" "}
              {school?.establishedYear &&
                `Est. ${school.establishedYear}. `}
              All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

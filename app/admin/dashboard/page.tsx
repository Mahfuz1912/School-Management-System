"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Users,
  GraduationCap,
  BookOpen,
  Wallet,
  ClipboardCheck,
  Bell,
  CalendarClock,
  ArrowRight,
  Award,
  UserPlus,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface DashboardData {
  school: {
    name: string;
    eiin: string;
    address: string;
  } | null;
  currentYear: {
    name: string;
  } | null;
  counts: {
    activeStudents: number;
    unrenewedStudents: number;
    staffCount: number;
    classCount: number;
    subjectCount: number;
    examCount: number;
    pendingLeaves: number;
  };
  attendanceToday: {
    studentPresent: number;
    studentAbsent: number;
    studentLate: number;
    studentTotal: number;
    teacherCheckedIn: number;
  };
  fees: {
    collected: number;
    pending: number;
  };
  recentNotices: {
    id: string;
    title: string;
    targetRole: string;
    createdAt: string;
  }[];
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/dashboard")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="text-muted-foreground flex items-center justify-center py-20 text-sm">
        Loading dashboard...
      </div>
    );
  }

  if (!data) {
    return (
      <p className="text-muted-foreground py-20 text-center text-sm">
        Failed to load dashboard overview.
      </p>
    );
  }

  const setupIncomplete =
    !data.school || data.school.name === "School Name" || !data.currentYear;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">
            {data.school?.name || "Admin Dashboard"}
          </h1>
          <p className="text-muted-foreground text-sm">
            {data.school?.eiin ? `EIIN: ${data.school.eiin}` : "School Overview"}{" "}
            {data.currentYear
              ? `· Study Year: ${data.currentYear.name}`
              : "· No active study year"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/school-setup">
              <Building2 className="mr-1 size-4" />
              School Setup
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/admin/students">
              <UserPlus className="mr-1 size-4" />
              Enroll Student
            </Link>
          </Button>
        </div>
      </div>

      {setupIncomplete && (
        <Card className="border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/30">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="text-sm">
              <p className="font-semibold">Complete your school setup</p>
              <p className="text-muted-foreground text-xs">
                Update your school profile and activate a current study year to
                unlock full workflows.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/school-setup">School Setup</Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/study-year">
                  <CalendarClock className="mr-1 size-4" />
                  Study Year
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <p className="text-muted-foreground text-xs font-medium uppercase">
                Active Students
              </p>
              <Users className="text-primary size-4" />
            </div>
            <p className="mt-2 text-2xl font-bold">
              {data.counts.activeStudents}
            </p>
            <p className="text-muted-foreground mt-1 text-xs">
              {data.counts.unrenewedStudents} unrenewed / old
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <p className="text-muted-foreground text-xs font-medium uppercase">
                Teaching Staff
              </p>
              <GraduationCap className="text-primary size-4" />
            </div>
            <p className="mt-2 text-2xl font-bold">{data.counts.staffCount}</p>
            <p className="text-muted-foreground mt-1 text-xs">
              {data.attendanceToday.teacherCheckedIn} checked in today ·{" "}
              {data.counts.pendingLeaves} pending leaves
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <p className="text-muted-foreground text-xs font-medium uppercase">
                Academics
              </p>
              <BookOpen className="text-primary size-4" />
            </div>
            <p className="mt-2 text-2xl font-bold">
              {data.counts.classCount} Classes
            </p>
            <p className="text-muted-foreground mt-1 text-xs">
              {data.counts.subjectCount} subjects · {data.counts.examCount}{" "}
              exams
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <p className="text-muted-foreground text-xs font-medium uppercase">
                Fee Collection
              </p>
              <Wallet className="text-emerald-600 size-4" />
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-600">
              {data.fees.collected.toLocaleString()}
            </p>
            <p className="text-muted-foreground mt-1 text-xs">
              Pending due: {data.fees.pending.toLocaleString()}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Attendance Today + Quick Links + Recent Notices */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="size-4" />
              Today&apos;s Attendance &amp; Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg border p-3">
                <p className="text-xl font-bold text-emerald-600">
                  {data.attendanceToday.studentPresent}
                </p>
                <p className="text-muted-foreground text-xs">Present</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xl font-bold text-red-600">
                  {data.attendanceToday.studentAbsent}
                </p>
                <p className="text-muted-foreground text-xs">Absent</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xl font-bold text-amber-600">
                  {data.attendanceToday.studentLate}
                </p>
                <p className="text-muted-foreground text-xs">Late</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/result-making">
                  <Award className="mr-1 size-4" />
                  Result Making
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/fees">
                  <Wallet className="mr-1 size-4" />
                  Manage Fees
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/renew-students">
                  Renew / Promote
                  <ArrowRight className="ml-1 size-3.5" />
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/routine">
                  Class Routine
                  <ArrowRight className="ml-1 size-3.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="size-4" />
              Recent Notices
            </CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/notices">View all</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentNotices.length === 0 ? (
              <p className="text-muted-foreground py-6 text-center text-sm">
                No notices posted yet.
              </p>
            ) : (
              <div className="space-y-3">
                {data.recentNotices.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                  >
                    <p className="truncate text-sm font-medium">{n.title}</p>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {n.targetRole}
                      </Badge>
                      <span className="text-muted-foreground text-xs">
                        {new Date(n.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

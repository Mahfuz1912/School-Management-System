"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Users, ClipboardCheck, CalendarOff, BarChart3, Bell } from "lucide-react";
import ProfileCard from "@/app/(shared)/profile-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface Profile {
  fullName: string;
  email: string | null;
  phone: string | null;
  photoUrl: string | null;
  dateOfBirth: string | null;
  address: string | null;
  role: string;
  createdAt: string;
}

interface Overview {
  totalStudents: number;
  totalTeachers: number;
  pendingLeaves: number;
  teacherCheckIns: number;
  attendanceToday: {
    present: number;
    absent: number;
    late: number;
    totalMarked: number;
    percentage: number;
  };
  recentNotices: {
    id: string;
    title: string;
    targetRole: string;
    createdAt: string;
  }[];
}

export default function HeadteacherDashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/headteacher/me").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/headteacher/dashboard").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([meData, overviewData]) => {
        setProfile(meData);
        setOverview(overviewData);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground text-sm">Loading...</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <p className="text-muted-foreground py-20 text-center text-sm">
        Failed to load profile.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {overview && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <p className="text-muted-foreground text-xs font-medium uppercase">
                    Total Students
                  </p>
                  <Users className="text-primary size-4" />
                </div>
                <p className="mt-2 text-2xl font-bold">
                  {overview.totalStudents}
                </p>
                <Link
                  href="/headteacher/results"
                  className="text-primary mt-1 inline-block text-xs hover:underline"
                >
                  View student results →
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <p className="text-muted-foreground text-xs font-medium uppercase">
                    Today&apos;s Attendance
                  </p>
                  <ClipboardCheck className="size-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-emerald-600">
                  {overview.attendanceToday.percentage.toFixed(1)}%
                </p>
                <p className="text-muted-foreground mt-1 text-xs">
                  {overview.attendanceToday.present} present ·{" "}
                  {overview.attendanceToday.absent} absent
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <p className="text-muted-foreground text-xs font-medium uppercase">
                    Teachers Checked In
                  </p>
                  <BarChart3 className="text-primary size-4" />
                </div>
                <p className="mt-2 text-2xl font-bold">
                  {overview.teacherCheckIns} / {overview.totalTeachers}
                </p>
                <Link
                  href="/headteacher/teachers"
                  className="text-primary mt-1 inline-block text-xs hover:underline"
                >
                  Teacher directory →
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <p className="text-muted-foreground text-xs font-medium uppercase">
                    Pending Leaves
                  </p>
                  <CalendarOff className="size-4 text-amber-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-amber-600">
                  {overview.pendingLeaves}
                </p>
                <Link
                  href="/headteacher/leave"
                  className="text-primary mt-1 inline-block text-xs hover:underline"
                >
                  Review applications →
                </Link>
              </CardContent>
            </Card>
          </div>

          {overview.recentNotices.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Bell className="size-4" />
                  Recent Notices
                </CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/headteacher/notices">Manage notices</Link>
                </Button>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2">
                {overview.recentNotices.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                  >
                    <span className="truncate font-medium">{n.title}</span>
                    <Badge variant="outline" className="shrink-0 text-xs">
                      {n.targetRole}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}

      <ProfileCard
        fullName={profile.fullName}
        photoUrl={profile.photoUrl}
        subtitle={profile.email}
        role="Headteacher"
        allowPhotoUpload
        allowEdit
        editEndpoint="/api/headteacher/me"
        onPhotoUploaded={(url) =>
          setProfile((prev) => (prev ? { ...prev, photoUrl: url } : prev))
        }
        onSaved={(data) =>
          setProfile((prev) => (prev ? { ...prev, ...data } : prev))
        }
        fields={[
          { label: "Full Name", value: profile.fullName, key: "fullName" },
          { label: "Email", value: profile.email },
          { label: "Phone", value: profile.phone, key: "phone" },
          { label: "Address", value: profile.address, key: "address" },
          {
            label: "Date of Birth",
            value: profile.dateOfBirth
              ? new Date(profile.dateOfBirth).toLocaleDateString()
              : null,
            key: "dateOfBirth",
          },
          {
            label: "Member Since",
            value: new Date(profile.createdAt).toLocaleDateString(),
          },
        ]}
      />
    </div>
  );
}

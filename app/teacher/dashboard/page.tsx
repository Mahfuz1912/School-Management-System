"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  BookOpen,
  Fingerprint,
  CalendarDays,
  CalendarOff,
  Bell,
} from "lucide-react";
import ProfileCard from "@/app/(shared)/profile-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRoutineTime } from "@/lib/utils";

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

interface TeacherOverview {
  assignmentsCount: number;
  classesCount: number;
  checkInStatus: "PRESENT" | "LATE" | "ABSENT" | null;
  pendingLeaves: number;
  todayClasses: {
    id: string;
    subject: string;
    className: string;
    sectionName: string;
    startTime: string;
    endTime: string;
  }[];
  recentNotices: {
    id: string;
    title: string;
    createdAt: string;
  }[];
}

export default function TeacherDashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [overview, setOverview] = useState<TeacherOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/teacher/me").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/teacher/dashboard").then((r) => (r.ok ? r.json() : null)),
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
                    Today&apos;s Check-in
                  </p>
                  <Fingerprint className="text-primary size-4" />
                </div>
                <div className="mt-2">
                  {overview.checkInStatus ? (
                    <Badge
                      className={
                        overview.checkInStatus === "PRESENT"
                          ? "bg-emerald-600"
                          : overview.checkInStatus === "LATE"
                            ? "bg-amber-600"
                            : "bg-red-600"
                      }
                    >
                      {overview.checkInStatus}
                    </Badge>
                  ) : (
                    <Badge variant="outline">Not Checked In</Badge>
                  )}
                </div>
                <Link
                  href="/teacher/check-in"
                  className="text-primary mt-2 inline-block text-xs hover:underline"
                >
                  {overview.checkInStatus ? "View history →" : "Check in now →"}
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <p className="text-muted-foreground text-xs font-medium uppercase">
                    Assigned Subjects
                  </p>
                  <BookOpen className="text-primary size-4" />
                </div>
                <p className="mt-2 text-2xl font-bold">
                  {overview.assignmentsCount}
                </p>
                <p className="text-muted-foreground mt-1 text-xs">
                  Across {overview.classesCount} class/section(s)
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <p className="text-muted-foreground text-xs font-medium uppercase">
                    Classes Today
                  </p>
                  <CalendarDays className="text-primary size-4" />
                </div>
                <p className="mt-2 text-2xl font-bold">
                  {overview.todayClasses.length}
                </p>
                <Link
                  href="/teacher/routine"
                  className="text-primary mt-1 inline-block text-xs hover:underline"
                >
                  Full weekly routine →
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
                  href="/teacher/leave"
                  className="text-primary mt-1 inline-block text-xs hover:underline"
                >
                  Manage leave →
                </Link>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarDays className="size-4" />
                  Today&apos;s Schedule
                </CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/teacher/attendance">Take Attendance</Link>
                </Button>
              </CardHeader>
              <CardContent>
                {overview.todayClasses.length === 0 ? (
                  <p className="text-muted-foreground py-4 text-center text-sm">
                    No classes scheduled for today.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {overview.todayClasses.map((cls) => (
                      <div
                        key={cls.id}
                        className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                      >
                        <div>
                          <p className="font-medium">{cls.subject}</p>
                          <p className="text-muted-foreground text-xs">
                            {cls.className} — {cls.sectionName}
                          </p>
                        </div>
                        <span className="text-muted-foreground font-mono text-xs">
                          {formatRoutineTime(cls.startTime)} –{" "}
                          {formatRoutineTime(cls.endTime)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Bell className="size-4" />
                  Recent Notices
                </CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/teacher/notices">View all</Link>
                </Button>
              </CardHeader>
              <CardContent>
                {overview.recentNotices.length === 0 ? (
                  <p className="text-muted-foreground py-4 text-center text-sm">
                    No notices available.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {overview.recentNotices.map((n) => (
                      <div
                        key={n.id}
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                      >
                        <span className="truncate font-medium">{n.title}</span>
                        <span className="text-muted-foreground shrink-0 text-xs">
                          {new Date(n.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <ProfileCard
        fullName={profile.fullName}
        photoUrl={profile.photoUrl}
        subtitle={profile.email}
        role="Teacher"
        allowPhotoUpload
        allowEdit
        editEndpoint="/api/teacher/me"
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

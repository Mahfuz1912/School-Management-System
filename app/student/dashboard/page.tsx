"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Award,
  Wallet,
  Clock,
  Bell,
  ArrowRight,
} from "lucide-react";
import ProfileCard from "@/app/(shared)/profile-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRoutineTime } from "@/lib/utils";

interface Profile {
  fullName: string;
  studentIdNumber: string;
  className: string;
  sectionName: string;
  admissionYear: number;
  guardianPhoneNumber: string;
  fatherName: string | null;
  motherName: string | null;
  dateOfBirth: string | null;
  bloodGroup: string | null;
  gender: string | null;
  phone: string | null;
  address: string | null;
  photoUrl: string | null;
  createdAt: string;
}

interface DashboardOverview {
  attendance: {
    present: number;
    absent: number;
    late: number;
    total: number;
    rate: number | null;
    todayStatus: "PRESENT" | "ABSENT" | "LATE" | null;
  };
  latestResult: {
    examName: string;
    examDate: string;
    overallGrade: string;
    overallGpa: number | null;
    overallPercentage: number;
    subjectCount: number;
  } | null;
  fees: {
    totalPending: number;
    pendingCount: number;
    totalPaid: number;
  };
  todaySchedule: {
    day: string;
    periods: {
      id: string;
      startTime: string;
      endTime: string;
      subject: string;
      teacher: string;
    }[];
  };
  recentNotices: {
    id: string;
    title: string;
    body: string;
    createdAt: string;
    postedBy: string;
  }[];
}

export default function StudentDashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetch("/api/student/me").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/student/dashboard").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([meData, dashData]) => {
        if (cancelled) return;
        if (meData && !meData.error) setProfile(meData);
        if (dashData && !dashData.error) setOverview(dashData);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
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
      <ProfileCard
        fullName={profile.fullName}
        photoUrl={profile.photoUrl}
        subtitle={profile.studentIdNumber}
        role="Student"
        allowPhotoUpload
        allowEdit
        editEndpoint="/api/student/me"
        onPhotoUploaded={(url) =>
          setProfile((prev) => (prev ? { ...prev, photoUrl: url } : prev))
        }
        onSaved={(saved) =>
          setProfile((prev) =>
            prev
              ? {
                  ...prev,
                  phone: (saved.phone as string | null | undefined) ?? null,
                  address: (saved.address as string | null | undefined) ?? null,
                }
              : prev,
          )
        }
        fields={[
          { label: "Full Name", value: profile.fullName },
          { label: "Student ID", value: profile.studentIdNumber },
          { label: "Class", value: profile.className },
          { label: "Section", value: profile.sectionName },
          { label: "Gender", value: profile.gender },
          {
            label: "Date of Birth",
            value: profile.dateOfBirth
              ? new Date(profile.dateOfBirth).toLocaleDateString("en-US", {
                  timeZone: "UTC",
                })
              : null,
          },
          { label: "Blood Group", value: profile.bloodGroup },
          { label: "Father's Name", value: profile.fatherName },
          { label: "Mother's Name", value: profile.motherName },
          { label: "Guardian Phone", value: profile.guardianPhoneNumber },
          { label: "Student Phone", value: profile.phone, key: "phone" },
          { label: "Address", value: profile.address, key: "address" },
          {
            label: "Admission Year",
            value: profile.admissionYear.toString(),
          },
          {
            label: "Enrolled On",
            value: new Date(profile.createdAt).toLocaleDateString(),
          },
        ]}
      />

      {overview && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link href="/student/attendance" className="block">
              <Card className="hover:border-primary/40 h-full transition-colors">
                <CardContent className="flex items-start justify-between pt-6">
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs font-medium">
                      This Month Attendance
                    </p>
                    <p className="text-2xl font-bold">
                      {overview.attendance.rate !== null
                        ? `${overview.attendance.rate}%`
                        : "—"}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {overview.attendance.total > 0
                        ? `${overview.attendance.present + overview.attendance.late}/${overview.attendance.total} days`
                        : "No records this month"}
                      {overview.attendance.todayStatus
                        ? ` · Today: ${overview.attendance.todayStatus}`
                        : ""}
                    </p>
                  </div>
                  <CalendarCheck className="text-primary size-5 shrink-0" />
                </CardContent>
              </Card>
            </Link>

            <Link href="/student/results" className="block">
              <Card className="hover:border-primary/40 h-full transition-colors">
                <CardContent className="flex items-start justify-between pt-6">
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs font-medium">
                      Latest Result
                    </p>
                    <p className="text-2xl font-bold">
                      {overview.latestResult
                        ? overview.latestResult.overallGpa !== null
                          ? `${overview.latestResult.overallGrade} (${overview.latestResult.overallGpa.toFixed(2)})`
                          : overview.latestResult.overallGrade
                        : "—"}
                    </p>
                    <p className="text-muted-foreground line-clamp-1 text-xs">
                      {overview.latestResult
                        ? `${overview.latestResult.examName} · ${overview.latestResult.overallPercentage}%`
                        : "No published results yet"}
                    </p>
                  </div>
                  <Award className="text-primary size-5 shrink-0" />
                </CardContent>
              </Card>
            </Link>

            <Link href="/student/fees" className="block">
              <Card className="hover:border-primary/40 h-full transition-colors">
                <CardContent className="flex items-start justify-between pt-6">
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs font-medium">
                      Pending Fees
                    </p>
                    <p className="text-2xl font-bold">
                      ৳{overview.fees.totalPending.toLocaleString()}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {overview.fees.pendingCount > 0
                        ? `${overview.fees.pendingCount} unpaid invoice${overview.fees.pendingCount > 1 ? "s" : ""}`
                        : "All dues cleared"}
                    </p>
                  </div>
                  <Wallet className="text-primary size-5 shrink-0" />
                </CardContent>
              </Card>
            </Link>

            <Link href="/student/routine" className="block">
              <Card className="hover:border-primary/40 h-full transition-colors">
                <CardContent className="flex items-start justify-between pt-6">
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs font-medium">
                      Today&apos;s Classes
                    </p>
                    <p className="text-2xl font-bold">
                      {overview.todaySchedule.periods.length}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {overview.todaySchedule.day}
                    </p>
                  </div>
                  <Clock className="text-primary size-5 shrink-0" />
                </CardContent>
              </Card>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Clock className="size-4" />
                  Today&apos;s Routine ({overview.todaySchedule.day})
                </CardTitle>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/student/routine">
                    Full Routine
                    <ArrowRight className="ml-1 size-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {overview.todaySchedule.periods.length === 0 ? (
                  <p className="text-muted-foreground py-4 text-center text-sm">
                    No classes scheduled for today.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {overview.todaySchedule.periods.map((period) => (
                      <div
                        key={period.id}
                        className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                      >
                        <div>
                          <p className="font-medium">{period.subject}</p>
                          <p className="text-muted-foreground text-xs">
                            {period.teacher}
                          </p>
                        </div>
                        <Badge variant="outline" className="shrink-0 text-xs">
                          {formatRoutineTime(period.startTime)} –{" "}
                          {formatRoutineTime(period.endTime)}
                        </Badge>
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
                <Button asChild variant="ghost" size="sm">
                  <Link href="/student/notices">
                    All Notices
                    <ArrowRight className="ml-1 size-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {overview.recentNotices.length === 0 ? (
                  <p className="text-muted-foreground py-4 text-center text-sm">
                    No notices yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {overview.recentNotices.map((notice) => (
                      <div
                        key={notice.id}
                        className="rounded-md border px-3 py-2.5 text-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium">{notice.title}</p>
                          <span className="text-muted-foreground shrink-0 text-xs">
                            {new Date(notice.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-muted-foreground mt-1 line-clamp-2 text-xs">
                          {notice.body}
                        </p>
                        <p className="text-muted-foreground mt-1 text-[11px]">
                          Posted by {notice.postedBy}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

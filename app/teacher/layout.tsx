"use client";

import {
  LayoutDashboard,
  ClipboardCheck,
  Fingerprint,
  FileSpreadsheet,
  CalendarDays,
  CalendarOff,
  Bell,
} from "lucide-react";
import DashboardShell, { type DashboardNavLink } from "@/components/dashboard-shell";

const navLinks: DashboardNavLink[] = [
  { href: "/teacher/dashboard", label: "Dashboard", icon: LayoutDashboard },
  {
    href: "/teacher/attendance",
    label: "Student Attendance",
    icon: ClipboardCheck,
  },
  { href: "/teacher/check-in", label: "My Check-in", icon: Fingerprint },
  {
    href: "/teacher/exam-marks",
    label: "Exam Marks",
    icon: FileSpreadsheet,
  },
  { href: "/teacher/routine", label: "Class Routine", icon: CalendarDays },
  { href: "/teacher/leave", label: "Leave", icon: CalendarOff },
  { href: "/teacher/notices", label: "Notices", icon: Bell },
];

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardShell
      title="Teacher Panel"
      brandIcon={ClipboardCheck}
      navLinks={navLinks}
    >
      {children}
    </DashboardShell>
  );
}

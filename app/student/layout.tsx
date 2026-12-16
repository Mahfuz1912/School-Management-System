"use client";

import {
  LayoutDashboard,
  BarChart3,
  ClipboardCheck,
  CalendarDays,
  Bell,
  Wallet,
} from "lucide-react";
import DashboardShell, { type DashboardNavLink } from "@/components/dashboard-shell";

const navLinks: DashboardNavLink[] = [
  { href: "/student/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/student/results", label: "My Results", icon: BarChart3 },
  {
    href: "/student/attendance",
    label: "Attendance",
    icon: ClipboardCheck,
  },
  { href: "/student/routine", label: "Class Routine", icon: CalendarDays },
  { href: "/student/fees", label: "My Fees", icon: Wallet },
  { href: "/student/notices", label: "Notices", icon: Bell },
];

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardShell
      title="Student Portal"
      brandIcon={BarChart3}
      navLinks={navLinks}
    >
      {children}
    </DashboardShell>
  );
}

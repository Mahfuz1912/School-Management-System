"use client";

import {
  LayoutDashboard,
  BarChart3,
  Users,
  ClipboardCheck,
  CalendarOff,
  Bell,
} from "lucide-react";
import DashboardShell, { type DashboardNavLink } from "@/components/dashboard-shell";

const navLinks: DashboardNavLink[] = [
  { href: "/headteacher/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/headteacher/results", label: "Results", icon: BarChart3 },
  { href: "/headteacher/teachers", label: "Teachers", icon: Users },
  {
    href: "/headteacher/attendance",
    label: "Attendance",
    icon: ClipboardCheck,
  },
  { href: "/headteacher/leave", label: "Leave Management", icon: CalendarOff },
  { href: "/headteacher/notices", label: "Notice Board", icon: Bell },
];

export default function HeadteacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardShell
      title="Headteacher"
      brandIcon={BarChart3}
      navLinks={navLinks}
      matchNestedRoutes
    >
      {children}
    </DashboardShell>
  );
}

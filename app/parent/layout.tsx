"use client";

import { LayoutDashboard, Baby, Bell } from "lucide-react";
import DashboardShell, {
  type DashboardNavLink,
} from "@/components/dashboard-shell";

const navLinks: DashboardNavLink[] = [
  { href: "/parent/dashboard", label: "My Children", icon: LayoutDashboard },
  { href: "/parent/notices", label: "Notices", icon: Bell },
];

export default function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardShell title="Parent Portal" brandIcon={Baby} navLinks={navLinks}>
      {children}
    </DashboardShell>
  );
}

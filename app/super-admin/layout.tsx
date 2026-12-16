"use client";

import { usePathname } from "next/navigation";
import { LayoutDashboard, Building2, ShieldCheck } from "lucide-react";
import DashboardShell, {
  type DashboardNavLink,
} from "@/components/dashboard-shell";

const navLinks: DashboardNavLink[] = [
  { href: "/super-admin/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/super-admin/schools", label: "Schools & Approvals", icon: Building2 },
  { href: "/super-admin/users", label: "Platform Admins", icon: ShieldCheck },
];

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (pathname === "/super-admin/login") {
    return <>{children}</>;
  }

  return (
    <DashboardShell
      title="SaaS Super Admin"
      brandIcon={ShieldCheck}
      navLinks={navLinks}
    >
      {children}
    </DashboardShell>
  );
}

"use client";

import {
  LayoutDashboard,
  Building2,
  BookOpen,
  GraduationCap,
  Users,
  CalendarDays,
  Bell,
  Images,
  UserCheck,
  UserX,
  CalendarClock,
  UserPlus,
  FileText,
  Award,
  ClipboardList,
  Wallet,
} from "lucide-react";
import DashboardShell, { type DashboardNavLink } from "@/components/dashboard-shell";

const navLinks: DashboardNavLink[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/school-setup", label: "School Setup", icon: Building2 },
  { href: "/admin/study-year", label: "Study Year", icon: CalendarClock },
  { href: "/admin/carousel", label: "Carousel", icon: Images },
  { href: "/admin/classes", label: "Classes", icon: BookOpen },
  { href: "/admin/subjects", label: "Subjects", icon: GraduationCap },
  { href: "/admin/students", label: "Students", icon: Users },
  { href: "/admin/renew-students", label: "Renew Students", icon: UserCheck },
  { href: "/admin/old-students", label: "Old Students", icon: UserX },
  { href: "/admin/teachers", label: "Teachers", icon: Users },
  { href: "/admin/assign-teachers", label: "Assign Teachers", icon: UserPlus },
  { href: "/admin/routine", label: "Class Routine", icon: CalendarDays },
  { href: "/admin/exam-grade", label: "Exam & Grade", icon: FileText },
  { href: "/admin/exams", label: "Exams", icon: ClipboardList },
  { href: "/admin/result-making", label: "Result Making", icon: Award },
  { href: "/admin/fees", label: "Fees & Payments", icon: Wallet },
  { href: "/admin/notices", label: "Notice Board", icon: Bell },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardShell
      title="SUPA School"
      brandIcon={Building2}
      navLinks={navLinks}
    >
      {children}
    </DashboardShell>
  );
}

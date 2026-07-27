"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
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
  Menu,
  X,
  LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const navLinks = [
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
  { href: "/admin/notices", label: "Notice Board", icon: Bell },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSignOut = async () => {
    await fetch("/api/auth/signout", { method: "POST" });
    router.push("/login");
  };

  const sidebarContent = (
    <div className="bg-sidebar text-sidebar-foreground flex h-full flex-col">
      <div className="flex items-center gap-2 px-4 py-5">
        <Building2 className="text-sidebar-primary size-5 shrink-0" />
        <span className="truncate text-sm font-semibold">SUPA School</span>
      </div>
      <Separator className="bg-sidebar-border" />
      <nav className="flex-1 space-y-1 px-2 py-3">
        {navLinks.map((link) => {
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setSidebarOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              )}
            >
              <link.icon className="size-4 shrink-0" />
              {link.label}
            </Link>
          );
        })}
      </nav>
      <Separator className="bg-sidebar-border" />
      <div className="p-2">
        <Button
          variant="ghost"
          className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground w-full justify-start gap-3"
          onClick={handleSignOut}
        >
          <LogOut className="size-4 shrink-0" />
          Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="border-sidebar-border hidden w-60 shrink-0 border-r md:block">
        {sidebarContent}
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-60">
            <div className="relative h-full">
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-2 right-2 z-10"
                onClick={() => setSidebarOpen(false)}
              >
                <X className="size-4" />
              </Button>
              {sidebarContent}
            </div>
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="border-border flex items-center border-b px-4 py-3 md:hidden">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="size-5" />
          </Button>
          <span className="ml-3 text-sm font-semibold">SUPA School</span>
        </header>
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

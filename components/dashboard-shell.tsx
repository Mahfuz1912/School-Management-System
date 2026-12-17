"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { Menu, X, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { createBrowserClient } from "@/lib/supabase-browser";
import { SchoolPackageExpired } from "@/components/school-package-expired";

export interface DashboardNavLink {
  href: string;
  label: string;
  icon: LucideIcon;
}

interface DashboardShellProps {
  title: string;
  brandIcon: LucideIcon;
  navLinks: DashboardNavLink[];
  matchNestedRoutes?: boolean;
  signOutRedirect?: string;
  children: React.ReactNode;
}

export default function DashboardShell({
  title,
  brandIcon: BrandIcon,
  navLinks,
  matchNestedRoutes = false,
  signOutRedirect,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [blockedAccess, setBlockedAccess] = useState<{
    schoolName?: string | null;
    slug?: string | null;
    reason?: string | null;
  } | null>(null);

  const isExemptRoute =
    pathname.startsWith("/super-admin") ||
    pathname.startsWith("/parent") ||
    pathname.includes("/parent/");

  useEffect(() => {
    if (isExemptRoute) return;
    let cancelled = false;
    fetch("/api/tenant/access")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d && d.ok === false) {
          setBlockedAccess({
            schoolName: d.schoolName ?? null,
            slug: d.slug ?? null,
            reason: d.reason ?? null,
          });
        }
      })
      .catch(() => {
        // Ignore network errors on client check; API guards enforce server-side
      });
    return () => {
      cancelled = true;
    };
  }, [isExemptRoute]);

  const ROLE_PREFIXES = new Set([
    "admin",
    "headteacher",
    "teacher",
    "student",
    "parent",
    "super-admin",
  ]);
  const pathSegments = pathname.split("/").filter(Boolean);
  const slugPrefix =
    pathSegments.length >= 2 &&
    !ROLE_PREFIXES.has(pathSegments[0]) &&
    ROLE_PREFIXES.has(pathSegments[1])
      ? `/${pathSegments[0]}`
      : "";

  const handleSignOut = async () => {
    try {
      const supabase = createBrowserClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore if Supabase env or browser storage is unavailable
    }
    await fetch("/api/auth/signout", { method: "POST" });
    router.push(signOutRedirect ?? (slugPrefix ? `${slugPrefix}/login` : "/login"));
    router.refresh();
  };

  const sidebarContent = (
    <div className="bg-sidebar text-sidebar-foreground flex h-full flex-col">
      <div className="flex items-center gap-2 px-4 py-5">
        <BrandIcon className="text-sidebar-primary size-5 shrink-0" />
        <span className="truncate text-sm font-semibold">{title}</span>
      </div>
      <Separator className="bg-sidebar-border" />
      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-3">
        {navLinks.map((link) => {
          const resolvedHref = slugPrefix
            ? `${slugPrefix}${link.href}`
            : link.href;
          const isActive =
            pathname === resolvedHref ||
            (matchNestedRoutes && pathname.startsWith(resolvedHref + "/"));
          return (
            <Link
              key={link.href}
              href={resolvedHref}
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

  if (blockedAccess && !isExemptRoute) {
    return (
      <SchoolPackageExpired
        schoolName={blockedAccess.schoolName}
        slug={blockedAccess.slug}
        reason={blockedAccess.reason}
      />
    );
  }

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
          <span className="ml-3 text-sm font-semibold">{title}</span>
        </header>
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

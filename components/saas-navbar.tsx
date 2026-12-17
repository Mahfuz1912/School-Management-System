"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GraduationCap } from "lucide-react";
import {
  LandingAuthControls,
  MobileLandingNav,
  type LandingAuthUser,
} from "@/components/landing-interactive";

const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/schools", label: "Schools" },
  { href: "/faq", label: "FAQ" },
];

export function SaasNavbar({
  authUser,
}: {
  authUser: LandingAuthUser | null;
}) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
      <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:gap-4">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-amber-400 shadow-xs">
            <GraduationCap className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm leading-tight font-bold tracking-tight text-slate-950">
              SUPA Campus
            </p>
            <p className="hidden truncate text-[11px] leading-tight text-slate-500 sm:block">
              School Management SaaS
            </p>
          </div>
        </Link>

        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-1 text-sm font-medium lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3.5 py-2 transition-colors ${
                  active
                    ? "bg-slate-950 font-semibold text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <LandingAuthControls authUser={authUser} />
          <MobileLandingNav authUser={authUser} />
        </div>
      </div>
    </header>
  );
}

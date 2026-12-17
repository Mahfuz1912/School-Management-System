import Link from "next/link";
import { GraduationCap, ShieldCheck } from "lucide-react";

export function SaasFooter() {
  return (
    <footer className="border-t border-white/10 bg-slate-950 text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-amber-400 text-slate-950">
              <GraduationCap className="size-4" />
            </div>
            <span className="font-bold">SUPA Campus</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            Multi-tenant Cloud School Management System empowering schools,
            teachers, students, and guardians.
          </p>
        </div>

        <div>
          <h4 className="mb-3 text-sm font-semibold">Platform</h4>
          <ul className="space-y-2 text-xs text-slate-300">
            <li>
              <Link href="/" className="transition-colors hover:text-white">
                Home Overview
              </Link>
            </li>
            <li>
              <Link
                href="/features"
                className="transition-colors hover:text-white"
              >
                Features &amp; Portals
              </Link>
            </li>
            <li>
              <Link
                href="/pricing"
                className="transition-colors hover:text-white"
              >
                Pricing &amp; Packages
              </Link>
            </li>
            <li>
              <Link
                href="/schools"
                className="transition-colors hover:text-white"
              >
                Schools Directory
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="mb-3 text-sm font-semibold">Portals</h4>
          <ul className="space-y-2 text-xs text-slate-300">
            <li>
              <Link
                href="/onboarding"
                className="transition-colors hover:text-white"
              >
                Buy Package / Register School
              </Link>
            </li>
            <li>
              <Link
                href="/login"
                className="transition-colors hover:text-white"
              >
                School Portal Login
              </Link>
            </li>
            <li>
              <Link
                href="/result-lookup"
                className="transition-colors hover:text-white"
              >
                Public Result Lookup
              </Link>
            </li>
            <li>
              <Link href="/faq" className="transition-colors hover:text-white">
                FAQ &amp; Support
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="mb-3 text-sm font-semibold">Administration</h4>
          <ul className="space-y-2 text-xs text-slate-300">
            <li>
              <Link
                href="/super-admin/login"
                className="inline-flex items-center gap-1.5 font-medium text-amber-400 hover:underline"
              >
                <ShieldCheck className="size-3.5" />
                Super Admin Login
              </Link>
            </li>
            <li>
              <Link
                href="/super-admin/dashboard"
                className="transition-colors hover:text-white"
              >
                Super Admin Console
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-slate-400">
        <p>
          &copy; {new Date().getFullYear()} SUPA Campus SaaS. All rights
          reserved.
        </p>
      </div>
    </footer>
  );
}

import Link from "next/link";
import { AlertTriangle, ArrowRight, CreditCard, Home, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function SchoolPackageExpired({
  schoolName,
  slug,
  reason,
}: {
  schoolName?: string | null;
  slug?: string | null;
  reason?: string | null;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 text-white">
      <Card className="w-full max-w-lg rounded-2xl border-amber-400/30 bg-slate-900 text-white shadow-2xl">
        <CardHeader className="items-center space-y-3 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-400">
            <AlertTriangle className="size-7" />
          </div>
          <CardTitle className="text-2xl font-extrabold text-white">
            Package Renewal Required
          </CardTitle>
          {schoolName && (
            <p className="text-sm font-semibold text-amber-300">
              {schoolName} {slug ? `(/${slug})` : ""}
            </p>
          )}
        </CardHeader>
        <CardContent className="space-y-5 text-center">
          <p className="text-sm leading-relaxed text-slate-300">
            {reason ||
              "Your school's subscription package has expired. Access to this portal is temporarily blocked until you renew your package and receive Super Admin approval."}
          </p>

          <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-left text-xs text-slate-300">
            <p className="font-semibold text-white">How to restore access:</p>
            <ol className="mt-1.5 list-inside list-decimal space-y-1">
              <li>Open your Buyer Dashboard and submit a package renewal.</li>
              <li>Wait for Super Admin approval to reactivate your campus.</li>
            </ol>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button
              asChild
              className="flex-1 bg-amber-400 font-semibold text-slate-950 hover:bg-amber-300"
            >
              <Link href="/account">
                <CreditCard className="mr-1.5 size-4" />
                Renew Package
                <ArrowRight className="ml-1.5 size-4" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="flex-1 border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
            >
              <Link href={slug ? `/${slug}/parent/dashboard` : "/parent/dashboard"}>
                <Users className="mr-1.5 size-4 text-teal-400" />
                Parent Portal
              </Link>
            </Button>
          </div>

          <div className="pt-1">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 transition-colors hover:text-white"
            >
              <Home className="size-3.5" />
              Back to SUPA Campus Home
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

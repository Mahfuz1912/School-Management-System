"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Building2,
  CreditCard,
  ExternalLink,
  GraduationCap,
  LogOut,
  PackageCheck,
  Plus,
  Printer,
  Receipt,
  Sparkles,
  Clock,
  ArrowUpRight,
  CheckCircle2,
} from "lucide-react";
import { createBrowserClient } from "@/lib/supabase-browser";
import {
  SAAS_PACKAGES,
  type BillingCycleKey,
  type PlanTierKey,
  getPackageByTier,
  getPackagePrice,
} from "@/lib/plans";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AccountSchool {
  id: string;
  slug: string;
  name: string;
  eiin: string;
  status: "PENDING" | "TRIAL" | "ACTIVE" | "SUSPENDED" | "REJECTED";
  planTier: PlanTierKey;
  requestedPlan: PlanTierKey | null;
  billingCycle: BillingCycleKey;
  monthlyPrice: number;
  maxStudents: number;
  maxTeachers: number;
  trialEndsAt: string | null;
  approvedAt: string | null;
  createdAt: string;
  studentCount: number;
  staffCount: number;
}

interface PurchaseRecord {
  id: string;
  schoolId: string;
  schoolName: string;
  schoolSlug: string;
  schoolEiin: string;
  planTier: PlanTierKey;
  billingCycle: string;
  amount: number;
  paymentNote: string | null;
  purchaseType: "NEW_SCHOOL" | "UPGRADE" | "RENEWAL";
  status: "PENDING" | "APPROVED" | "REJECTED";
  approvedAt: string | null;
  createdAt: string;
}

interface AccountResponse {
  user: {
    id: string;
    fullName: string | null;
    email: string | null;
    createdAt: string;
  };
  summary: {
    totalSpent: number;
    totalPurchases: number;
    approvedPurchasesCount: number;
    activeSchoolsCount: number;
    pendingPurchasesCount: number;
  };
  schools: AccountSchool[];
  purchases: PurchaseRecord[];
}

function statusBadgeVariant(status: string) {
  if (status === "ACTIVE" || status === "TRIAL" || status === "APPROVED") {
    return "default" as const;
  }
  if (status === "REJECTED" || status === "SUSPENDED") {
    return "destructive" as const;
  }
  return "secondary" as const;
}

export default function BuyerAccountDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<AccountResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  // Upgrade modal state
  const [upgradeSchool, setUpgradeSchool] = useState<AccountSchool | null>(null);
  const [upgradeTier, setUpgradeTier] = useState<PlanTierKey>("PRO");
  const [upgradeCycle, setUpgradeCycle] = useState<BillingCycleKey>("MONTHLY");
  const [upgradeType, setUpgradeType] = useState<"UPGRADE" | "RENEWAL">("UPGRADE");
  const [paymentNote, setPaymentNote] = useState("");
  const [submittingUpgrade, setSubmittingUpgrade] = useState(false);

  // Receipt modal state
  const [receipt, setReceipt] = useState<PurchaseRecord | null>(null);

  const loadAccount = useCallback(async () => {
    try {
      const res = await fetch("/api/saas/account");
      if (res.status === 401) {
        router.push("/onboarding");
        return;
      }
      if (!res.ok) {
        toast.error("Failed to load your buyer account");
        return;
      }
      const json = (await res.json()) as AccountResponse;
      setData(json);
    } catch {
      toast.error("Network error loading buyer account");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/saas/account")
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          router.push("/onboarding");
          return;
        }
        if (!res.ok) {
          toast.error("Failed to load your buyer account");
          return;
        }
        const json = (await res.json()) as AccountResponse;
        if (!cancelled) setData(json);
      })
      .catch(() => {
        if (!cancelled) toast.error("Network error loading buyer account");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleLogout = async () => {
    try {
      const supabase = createBrowserClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore
    }
    await fetch("/api/auth/signout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const handleOpenAdmin = async (schoolId: string) => {
    setSwitchingId(schoolId);
    try {
      const res = await fetch("/api/saas/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schoolId }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Unable to open school portal");
        return;
      }
      router.push(json.redirect || "/admin/dashboard");
    } catch {
      toast.error("Network error opening school portal");
    } finally {
      setSwitchingId(null);
    }
  };

  const openUpgradeModal = (school: AccountSchool) => {
    setUpgradeSchool(school);
    setUpgradeTier(school.planTier === "TRIAL" ? "BASIC" : school.planTier);
    setUpgradeCycle(school.billingCycle === "YEARLY" ? "YEARLY" : "MONTHLY");
    setUpgradeType("UPGRADE");
    setPaymentNote("");
  };

  const handleSubmitUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upgradeSchool) return;
    setSubmittingUpgrade(true);
    try {
      const res = await fetch("/api/saas/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolId: upgradeSchool.id,
          planTier: upgradeTier,
          billingCycle: upgradeCycle,
          purchaseType: upgradeType,
          paymentNote: paymentNote.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to submit package request");
        return;
      }
      toast.success("Package request submitted! Pending Super Admin approval.");
      setUpgradeSchool(null);
      await loadAccount();
    } catch {
      toast.error("Network error submitting request");
    } finally {
      setSubmittingUpgrade(false);
    }
  };

  const upgradePrice = getPackagePrice(upgradeTier, upgradeCycle);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex size-10 items-center justify-center rounded-xl bg-slate-950 text-amber-400 shadow-xs">
              <GraduationCap className="size-5" />
            </div>
            <div>
              <p className="text-sm font-bold leading-tight text-slate-950">
                SUPA Campus
              </p>
              <p className="text-[11px] leading-tight text-slate-500">
                Buyer Account &amp; Billing
              </p>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            {data?.user && (
              <div className="hidden items-center gap-2.5 rounded-full border border-slate-200 bg-slate-50 py-1 pr-3 pl-1.5 sm:flex">
                <div className="flex size-7 items-center justify-center rounded-full bg-slate-950 text-xs font-bold text-amber-400">
                  {(data.user.fullName || data.user.email || "B")
                    .charAt(0)
                    .toUpperCase()}
                </div>
                <div className="text-left">
                  <p className="text-xs font-semibold leading-tight text-slate-900">
                    {data.user.fullName || "School Buyer"}
                  </p>
                  <p className="text-[10px] leading-tight text-slate-500">
                    {data.user.email}
                  </p>
                </div>
              </div>
            )}
            {(!data || data.schools.length === 0) && (
              <Button
                size="sm"
                className="bg-slate-950 text-white hover:bg-slate-800"
                asChild
              >
                <Link href="/onboarding">
                  <Plus className="mr-1.5 size-4 text-amber-400" />
                  Register School
                </Link>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-slate-200 text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              onClick={handleLogout}
            >
              <LogOut className="mr-1.5 size-4" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8">
        {/* Executive Buyer Banner */}
        <section className="relative overflow-hidden rounded-2xl bg-slate-950 p-6 text-white shadow-lg md:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-amber-500/15 blur-3xl"
          />
          <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="space-y-2">
              <Badge
                variant="outline"
                className="border-amber-400/30 bg-amber-400/10 text-amber-300"
              >
                <Sparkles className="mr-1.5 size-3 text-amber-400" />
                Buyer Workspace
              </Badge>
              <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">
                My SaaS Purchases &amp; Schools
              </h1>
              <p className="max-w-2xl text-sm text-slate-300">
                Track every package purchased, monitor student &amp; staff
                capacity, download receipts, and launch your school admin
                portal.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button
                variant="outline"
                className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
                asChild
              >
                <Link href="/pricing">View All Plans</Link>
              </Button>
              {data && data.schools.length > 0 ? (
                <Button
                  className="bg-amber-400 font-semibold text-slate-950 hover:bg-amber-300"
                  onClick={() => openUpgradeModal(data.schools[0])}
                >
                  <Sparkles className="mr-1.5 size-4" />
                  Upgrade / Renew
                </Button>
              ) : (
                <Button
                  className="bg-amber-400 font-semibold text-slate-950 hover:bg-amber-300"
                  asChild
                >
                  <Link href="/onboarding">
                    <Plus className="mr-1.5 size-4" />
                    Register School
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </section>

        {/* Summary KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="rounded-2xl border-slate-200 bg-white shadow-xs">
            <CardContent className="flex items-center justify-between pt-6">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Total Approved Spend
                </p>
                <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-950">
                  ৳{(data?.summary.totalSpent ?? 0).toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Across {data?.summary.approvedPurchasesCount ?? 0} approved
                  orders
                </p>
              </div>
              <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                <CreditCard className="size-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-slate-200 bg-white shadow-xs">
            <CardContent className="flex items-center justify-between pt-6">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Total Packages Bought
                </p>
                <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-950">
                  {data?.summary.totalPurchases ?? 0}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  New, upgrades &amp; renewals
                </p>
              </div>
              <div className="flex size-11 items-center justify-center rounded-xl bg-slate-950 text-amber-400">
                <PackageCheck className="size-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-slate-200 bg-white shadow-xs">
            <CardContent className="flex items-center justify-between pt-6">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Active Schools
                </p>
                <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-950">
                  {data?.summary.activeSchoolsCount ?? 0}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Of {data?.schools.length ?? 0} total registered
                </p>
              </div>
              <div className="flex size-11 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600">
                <Building2 className="size-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-slate-200 bg-white shadow-xs">
            <CardContent className="flex items-center justify-between pt-6">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Pending Approvals
                </p>
                <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-950">
                  {data?.summary.pendingPurchasesCount ?? 0}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Waiting for Super Admin
                </p>
              </div>
              <div className="flex size-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600">
                <Clock className="size-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* My Schools & Portals */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-950">
              My Registered School
            </h2>
            <p className="text-xs text-slate-500">
              One school is allowed per email. Use Upgrade / Renew to purchase
              additional plans.
            </p>
          </div>

          {loading ? (
            <Card className="rounded-2xl border-slate-200 bg-white">
              <CardContent className="py-10 text-center text-sm text-slate-500">
                Loading your schools...
              </CardContent>
            </Card>
          ) : !data || data.schools.length === 0 ? (
            <Card className="rounded-2xl border-slate-200 bg-white">
              <CardContent className="py-12 text-center">
                <Building2 className="mx-auto mb-3 size-8 text-slate-400" />
                <p className="font-semibold text-slate-900">
                  No school packages purchased yet
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Choose a SaaS package to launch your first school portal.
                </p>
                <Button
                  className="mt-4 bg-slate-950 text-white hover:bg-slate-800"
                  asChild
                >
                  <Link href="/onboarding">
                    <Sparkles className="mr-1.5 size-4 text-amber-400" />
                    Choose a Package
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {data.schools.map((school) => {
                const pkg = getPackageByTier(school.planTier);
                const isLive =
                  school.status === "ACTIVE" || school.status === "TRIAL";
                const studentPct =
                  school.maxStudents > 0
                    ? Math.min(
                        100,
                        Math.round(
                          (school.studentCount / school.maxStudents) * 100
                        )
                      )
                    : 0;
                const staffPct =
                  school.maxTeachers > 0
                    ? Math.min(
                        100,
                        Math.round(
                          (school.staffCount / school.maxTeachers) * 100
                        )
                      )
                    : 0;

                return (
                  <Card
                    key={school.id}
                    className="flex flex-col justify-between rounded-2xl border-slate-200 bg-white shadow-sm"
                  >
                    <CardHeader className="border-b border-slate-100 pb-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-amber-400">
                            <Building2 className="size-5" />
                          </div>
                          <div>
                            <CardTitle className="text-base font-bold text-slate-950">
                              {school.name}
                            </CardTitle>
                            <p className="mt-0.5 font-mono text-xs text-slate-500">
                              EIIN: {school.eiin} · /{school.slug}
                            </p>
                          </div>
                        </div>
                        <Badge variant={statusBadgeVariant(school.status)}>
                          {school.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4 pt-4 text-sm">
                      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                        <span className="text-slate-500">Active Plan</span>
                        <span className="font-bold text-slate-950">
                          {pkg.name} ({school.billingCycle})
                        </span>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5 rounded-xl border border-slate-200/80 p-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500">Students</span>
                            <span className="font-mono font-semibold text-slate-900">
                              {school.studentCount}/{school.maxStudents}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-amber-500 transition-all"
                              style={{ width: `${studentPct}%` }}
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5 rounded-xl border border-slate-200/80 p-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500">Staff</span>
                            <span className="font-mono font-semibold text-slate-900">
                              {school.staffCount}/{school.maxTeachers}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-teal-500 transition-all"
                              style={{ width: `${staffPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {isLive && (
                          <>
                            <Button
                              size="sm"
                              className="bg-slate-950 text-white hover:bg-slate-800"
                              disabled={switchingId === school.id}
                              onClick={() => void handleOpenAdmin(school.id)}
                            >
                              {switchingId === school.id
                                ? "Opening..."
                                : "Open School Admin"}
                              <ArrowUpRight className="ml-1 size-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-slate-200"
                              asChild
                            >
                              <Link href={`/${school.slug}`} target="_blank">
                                Public Portal
                                <ExternalLink className="ml-1 size-3.5" />
                              </Link>
                            </Button>
                          </>
                        )}
                        <Button
                          size="sm"
                          className="bg-amber-400 font-semibold text-slate-950 hover:bg-amber-300"
                          onClick={() => openUpgradeModal(school)}
                        >
                          <Sparkles className="mr-1 size-3.5" />
                          Upgrade / Renew
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Purchase & Billing History */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Receipt className="size-5 text-amber-600" />
            <h2 className="text-lg font-bold text-slate-950">
              Package Purchase &amp; Billing History
            </h2>
          </div>

          <Card className="rounded-2xl border-slate-200 bg-white shadow-xs">
            <CardContent className="overflow-x-auto pt-4">
              {!data || data.purchases.length === 0 ? (
                <p className="text-muted-foreground py-8 text-center text-sm">
                  No package transactions recorded yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>School</TableHead>
                      <TableHead>Package</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Payment Note</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Invoice</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.purchases.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="text-xs whitespace-nowrap">
                          {new Date(p.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <p className="text-sm font-medium">{p.schoolName}</p>
                          <p className="text-muted-foreground font-mono text-[11px]">
                            /{p.schoolSlug}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="font-semibold">
                            {getPackageByTier(p.planTier).name}
                          </span>{" "}
                          <span className="text-muted-foreground">
                            ({p.billingCycle})
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px]">
                            {p.purchaseType.replace("_", " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-sm font-semibold">
                          ৳{p.amount.toLocaleString()}
                        </TableCell>
                        <TableCell className="max-w-44 truncate text-xs">
                          {p.paymentNote || "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusBadgeVariant(p.status)}>
                            {p.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setReceipt(p)}
                          >
                            <Printer className="mr-1 size-3.5" />
                            Receipt
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </section>
      </main>

      {/* Upgrade / Renewal Modal */}
      <Dialog
        open={!!upgradeSchool}
        onOpenChange={(open) => !open && setUpgradeSchool(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Upgrade or Renew — {upgradeSchool?.name}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitUpgrade} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Request Type</Label>
                <div className="mt-1 flex gap-2">
                  {(["UPGRADE", "RENEWAL"] as const).map((t) => (
                    <Button
                      key={t}
                      type="button"
                      size="sm"
                      variant={upgradeType === t ? "default" : "outline"}
                      className="flex-1"
                      onClick={() => setUpgradeType(t)}
                    >
                      {t === "UPGRADE" ? "Upgrade" : "Renewal"}
                    </Button>
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-xs">Billing Cycle</Label>
                <div className="mt-1 flex gap-2">
                  {(["MONTHLY", "YEARLY"] as const).map((c) => (
                    <Button
                      key={c}
                      type="button"
                      size="sm"
                      variant={upgradeCycle === c ? "default" : "outline"}
                      className="flex-1"
                      onClick={() => setUpgradeCycle(c)}
                    >
                      {c === "MONTHLY" ? "Monthly" : "Yearly"}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <Label className="text-xs">Select Package</Label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {SAAS_PACKAGES.map((pkg) => {
                  const selected = upgradeTier === pkg.tier;
                  const price =
                    upgradeCycle === "YEARLY"
                      ? pkg.yearlyPrice
                      : pkg.monthlyPrice;
                  return (
                    <button
                      key={pkg.tier}
                      type="button"
                      onClick={() => setUpgradeTier(pkg.tier)}
                      className={`rounded-xl border p-3 text-left transition-all ${
                        selected
                          ? "border-primary bg-primary/5 ring-primary ring-1"
                          : "hover:border-primary/40"
                      }`}
                    >
                      <p className="text-sm font-semibold">{pkg.name}</p>
                      <p className="text-muted-foreground text-xs">
                        ৳{price.toLocaleString()}/
                        {upgradeCycle === "YEARLY" ? "yr" : "mo"}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <Label htmlFor="upgradeNote" className="text-xs">
                Payment Reference / Transaction ID (Optional)
              </Label>
              <Input
                id="upgradeNote"
                placeholder="e.g. bKash TrxID 9X8Y7Z..."
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                className="mt-1"
              />
            </div>

            <div className="bg-muted/50 flex items-center justify-between rounded-lg border px-4 py-2.5 text-sm">
              <span className="text-muted-foreground">Payable Amount:</span>
              <span className="font-mono text-base font-bold">
                ৳{upgradePrice.toLocaleString()}
              </span>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setUpgradeSchool(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submittingUpgrade}>
                {submittingUpgrade ? "Submitting..." : "Submit Request"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Printable Receipt Modal */}
      <Dialog
        open={!!receipt}
        onOpenChange={(open) => !open && setReceipt(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="text-emerald-600 size-5" />
              SaaS Package Receipt
            </DialogTitle>
          </DialogHeader>
          {receipt && (
            <div className="space-y-3 rounded-xl border p-4 text-sm">
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Receipt ID</span>
                <span className="font-mono text-xs">{receipt.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">School</span>
                <span className="font-semibold">{receipt.schoolName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Package</span>
                <span>
                  {getPackageByTier(receipt.planTier).name} (
                  {receipt.billingCycle})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Type</span>
                <span>{receipt.purchaseType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-mono font-bold">
                  ৳{receipt.amount.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge variant={statusBadgeVariant(receipt.status)}>
                  {receipt.status}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Date</span>
                <span>{new Date(receipt.createdAt).toLocaleString()}</span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReceipt(null)}>
              Close
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="mr-1.5 size-4" />
              Print
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

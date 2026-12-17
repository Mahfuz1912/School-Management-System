"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Building2,
  CheckCircle2,
  Clock,
  Ban,
  Users,
  GraduationCap,
  ArrowRight,
  ExternalLink,
  Check,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface DashboardData {
  stats: {
    totalSchools: number;
    pendingSchools: number;
    trialSchools: number;
    activeSchools: number;
    suspendedSchools: number;
    totalStudents: number;
    totalStaff: number;
  };
  pendingApprovals: {
    id: string;
    slug: string;
    name: string;
    eiin: string;
    requestedPlan: string;
    billingCycle: string;
    monthlyPrice: number;
    paymentNote: string | null;
    createdAt: string;
    buyerName: string | null;
    buyerEmail: string | null;
  }[];
  pendingPurchases?: {
    id: string;
    schoolId: string;
    schoolName: string;
    schoolSlug: string;
    schoolEiin: string;
    planTier: string;
    billingCycle: string;
    amount: number;
    purchaseType: string;
    paymentNote: string | null;
    createdAt: string;
    buyerName: string | null;
    buyerEmail: string | null;
  }[];
  recentSchools: {
    id: string;
    slug: string;
    name: string;
    eiin: string;
    status: "PENDING" | "TRIAL" | "ACTIVE" | "SUSPENDED" | "REJECTED";
    planTier: string;
    monthlyPrice: number;
    maxStudents: number;
    maxTeachers: number;
    trialEndsAt: string | null;
    createdAt: string;
    studentCount: number;
    staffCount: number;
  }[];
}

function getStatusVariant(status: string) {
  switch (status) {
    case "ACTIVE":
      return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200";
    case "TRIAL":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
    case "PENDING":
      return "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200";
    case "SUSPENDED":
    case "REJECTED":
      return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export default function SuperAdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const reload = useCallback(() => setReloadTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/super-admin/dashboard")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const handleDecision = async (id: string, action: "APPROVE" | "REJECT") => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/super-admin/schools/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || "Failed");
      toast.success(
        action === "APPROVE"
          ? `Approved ${out.name}!`
          : `Rejected ${out.name}`,
      );
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  };

  const handlePurchaseDecision = async (
    schoolId: string,
    purchaseId: string,
    action: "APPROVE" | "REJECT",
  ) => {
    setBusyId(purchaseId);
    try {
      const res = await fetch(`/api/super-admin/schools/${schoolId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, purchaseId }),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || "Failed");
      toast.success(
        action === "APPROVE"
          ? "Package upgrade/renewal approved!"
          : "Package request rejected.",
      );
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="text-muted-foreground flex items-center justify-center py-20 text-sm">
        Loading platform overview...
      </div>
    );
  }

  if (!data) {
    return (
      <p className="text-muted-foreground py-20 text-center text-sm">
        Failed to load platform metrics.
      </p>
    );
  }

  const totalPending =
    data.pendingApprovals.length + (data.pendingPurchases?.length ?? 0);

  return (
    <div className="space-y-7">
      {/* Executive Platform Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-slate-950 p-6 text-white shadow-lg md:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-amber-500/15 blur-3xl"
        />
        <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="border-amber-400/30 bg-amber-400/10 text-amber-300"
              >
                Super Admin Console
              </Badge>
              {totalPending > 0 && (
                <Badge className="bg-amber-400 text-slate-950 font-semibold">
                  {totalPending} Pending Action{totalPending > 1 ? "s" : ""}
                </Badge>
              )}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">
              Platform Overview
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              Approve school package requests, monitor tenant statuses, and
              manage campus capacity across the SaaS network.
            </p>
          </div>
          <Button
            asChild
            className="bg-amber-400 font-semibold text-slate-950 hover:bg-amber-300"
          >
            <Link href="/super-admin/schools">
              Manage All Schools
              <ArrowRight className="ml-1.5 size-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Card className="rounded-2xl border-slate-200 bg-white shadow-xs">
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Pending Approvals
              </p>
              <p className="mt-1 text-2xl font-extrabold text-amber-600">
                {data.stats.pendingSchools}
              </p>
            </div>
            <div className="flex size-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600">
              <Clock className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 bg-white shadow-xs">
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Active Schools
              </p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-600">
                {data.stats.activeSchools}
              </p>
            </div>
            <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 bg-white shadow-xs">
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-xs font-medium text-slate-500">Free Trials</p>
              <p className="mt-1 text-2xl font-extrabold text-sky-600">
                {data.stats.trialSchools}
              </p>
            </div>
            <div className="flex size-11 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
              <Building2 className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 bg-white shadow-xs">
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-xs font-medium text-slate-500">Suspended</p>
              <p className="mt-1 text-2xl font-extrabold text-red-600">
                {data.stats.suspendedSchools}
              </p>
            </div>
            <div className="flex size-11 items-center justify-center rounded-xl bg-red-500/10 text-red-600">
              <Ban className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 bg-white shadow-xs">
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Platform Students
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-950">
                {data.stats.totalStudents.toLocaleString()}
              </p>
            </div>
            <div className="flex size-11 items-center justify-center rounded-xl bg-slate-950 text-amber-400">
              <GraduationCap className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 bg-white shadow-xs">
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Platform Staff
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-950">
                {data.stats.totalStaff.toLocaleString()}
              </p>
            </div>
            <div className="flex size-11 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600">
              <Users className="size-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pending Approvals Section */}
      <Card
        className={`rounded-2xl bg-white shadow-sm ${
          data.pendingApprovals.length > 0
            ? "border-amber-300 ring-1 ring-amber-200/70"
            : "border-slate-200"
        }`}
      >
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-950">
            <span className="flex size-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600">
              <Clock className="size-4" />
            </span>
            Pending School Package Approvals ({data.pendingApprovals.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto pt-4">
          {data.pendingApprovals.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No pending school requests right now.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>School &amp; Buyer</TableHead>
                  <TableHead>Package &amp; Price</TableHead>
                  <TableHead>Payment / Ref Note</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.pendingApprovals.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <p className="font-semibold text-slate-950">{p.name}</p>
                      <p className="font-mono text-xs text-slate-500">
                        EIIN: {p.eiin} · /{p.slug}
                      </p>
                      {p.buyerEmail && (
                        <p className="mt-0.5 text-xs text-slate-500">
                          Buyer: {p.buyerName ? `${p.buyerName} (` : ""}
                          {p.buyerEmail}
                          {p.buyerName ? ")" : ""}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="font-semibold">
                        {p.requestedPlan}
                      </Badge>
                      <p className="mt-1 font-mono text-xs font-semibold text-slate-800">
                        ৳{p.monthlyPrice.toLocaleString()} ({p.billingCycle})
                      </p>
                    </TableCell>
                    <TableCell className="max-w-xs text-xs text-slate-600">
                      {p.paymentNote || "—"}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="space-x-2 text-right whitespace-nowrap">
                      <Button
                        size="sm"
                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                        disabled={busyId === p.id}
                        onClick={() => void handleDecision(p.id, "APPROVE")}
                      >
                        <Check className="mr-1 size-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
                        disabled={busyId === p.id}
                        onClick={() => void handleDecision(p.id, "REJECT")}
                      >
                        <X className="mr-1 size-3.5" />
                        Reject
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {data.pendingPurchases && data.pendingPurchases.length > 0 && (
        <Card className="rounded-2xl border-amber-300 bg-white shadow-sm ring-1 ring-amber-200/70">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-950">
              <span className="flex size-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600">
                <Clock className="size-4" />
              </span>
              Pending Package Upgrades &amp; Renewals (
              {data.pendingPurchases.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto pt-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>School / Buyer</TableHead>
                  <TableHead>Requested Package</TableHead>
                  <TableHead>Payment Note</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.pendingPurchases.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <p className="font-semibold text-slate-950">
                        {p.schoolName}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        EIIN: {p.schoolEiin} · /{p.schoolSlug}
                      </p>
                      {p.buyerEmail && (
                        <p className="text-xs text-slate-500">{p.buyerEmail}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="secondary" className="font-semibold">
                          {p.planTier}
                        </Badge>
                        <Badge variant="outline">{p.purchaseType}</Badge>
                      </div>
                      <p className="mt-1 font-mono text-xs font-semibold text-slate-800">
                        ৳{p.amount.toLocaleString()} ({p.billingCycle})
                      </p>
                    </TableCell>
                    <TableCell className="max-w-xs text-xs text-slate-600">
                      {p.paymentNote || "—"}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="space-x-2 text-right whitespace-nowrap">
                      <Button
                        size="sm"
                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                        disabled={busyId === p.id}
                        onClick={() =>
                          void handlePurchaseDecision(
                            p.schoolId,
                            p.id,
                            "APPROVE",
                          )
                        }
                      >
                        <Check className="mr-1 size-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
                        disabled={busyId === p.id}
                        onClick={() =>
                          void handlePurchaseDecision(
                            p.schoolId,
                            p.id,
                            "REJECT",
                          )
                        }
                      >
                        <X className="mr-1 size-3.5" />
                        Reject
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card className="rounded-2xl border-slate-200 bg-white shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-950">
            Recent Schools
          </CardTitle>
          <Button asChild variant="outline" size="sm" className="border-slate-200">
            <Link href="/super-admin/schools">View All</Link>
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto pt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>School</TableHead>
                <TableHead>Portal</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead className="text-right">Students</TableHead>
                <TableHead className="text-right">Staff</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.recentSchools.map((s) => {
                const pct =
                  s.maxStudents > 0
                    ? Math.min(
                        100,
                        Math.round((s.studentCount / s.maxStudents) * 100)
                      )
                    : 0;
                return (
                  <TableRow key={s.id}>
                    <TableCell>
                      <p className="font-semibold text-slate-950">{s.name}</p>
                      <p className="text-xs text-slate-500">EIIN: {s.eiin}</p>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/${s.slug}`}
                        className="inline-flex items-center gap-1 font-mono text-xs font-medium text-slate-900 hover:text-amber-600 hover:underline"
                      >
                        /{s.slug}
                        <ExternalLink className="size-3" />
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={getStatusVariant(s.status)}
                      >
                        {s.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs font-medium text-slate-800">
                      {s.planTier} (৳{s.monthlyPrice.toLocaleString()})
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="ml-auto w-24 space-y-1">
                        <p className="font-mono text-xs font-medium text-slate-800">
                          {s.studentCount}/{s.maxStudents}
                        </p>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-amber-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-medium text-slate-800">
                      {s.staffCount}/{s.maxTeachers}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

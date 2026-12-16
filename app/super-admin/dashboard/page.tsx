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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Platform Overview</h1>
          <p className="text-muted-foreground text-sm">
            Approve school package requests, monitor statuses, and manage tenant
            quotas.
          </p>
        </div>
        <Button asChild size="sm">
          <Link href="/super-admin/schools">
            Manage All Schools
            <ArrowRight className="ml-1.5 size-4" />
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Card>
          <CardContent className="flex items-start justify-between pt-5">
            <div>
              <p className="text-muted-foreground text-xs">Pending Approvals</p>
              <p className="mt-1 text-2xl font-bold text-amber-600">
                {data.stats.pendingSchools}
              </p>
            </div>
            <Clock className="size-5 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-start justify-between pt-5">
            <div>
              <p className="text-muted-foreground text-xs">Active Schools</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">
                {data.stats.activeSchools}
              </p>
            </div>
            <CheckCircle2 className="size-5 text-emerald-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-start justify-between pt-5">
            <div>
              <p className="text-muted-foreground text-xs">Free Trials</p>
              <p className="mt-1 text-2xl font-bold text-blue-600">
                {data.stats.trialSchools}
              </p>
            </div>
            <Building2 className="size-5 text-blue-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-start justify-between pt-5">
            <div>
              <p className="text-muted-foreground text-xs">Suspended</p>
              <p className="mt-1 text-2xl font-bold text-red-600">
                {data.stats.suspendedSchools}
              </p>
            </div>
            <Ban className="size-5 text-red-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-start justify-between pt-5">
            <div>
              <p className="text-muted-foreground text-xs">Platform Students</p>
              <p className="mt-1 text-2xl font-bold">
                {data.stats.totalStudents.toLocaleString()}
              </p>
            </div>
            <GraduationCap className="text-primary size-5" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-start justify-between pt-5">
            <div>
              <p className="text-muted-foreground text-xs">Platform Staff</p>
              <p className="mt-1 text-2xl font-bold">
                {data.stats.totalStaff.toLocaleString()}
              </p>
            </div>
            <Users className="text-primary size-5" />
          </CardContent>
        </Card>
      </div>

      {/* Pending Approvals Section */}
      <Card className={data.pendingApprovals.length > 0 ? "border-amber-400" : ""}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="size-4 text-amber-600" />
            Pending School Package Approvals ({data.pendingApprovals.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {data.pendingApprovals.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">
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
                      <p className="font-medium">{p.name}</p>
                      <p className="text-muted-foreground text-xs">
                        EIIN: {p.eiin} · /{p.slug}
                      </p>
                      {p.buyerEmail && (
                        <p className="text-muted-foreground text-xs">
                          Buyer: {p.buyerName ? `${p.buyerName} (` : ""}
                          {p.buyerEmail}
                          {p.buyerName ? ")" : ""}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{p.requestedPlan}</Badge>
                      <p className="mt-1 font-mono text-xs">
                        ৳{p.monthlyPrice.toLocaleString()} ({p.billingCycle})
                      </p>
                    </TableCell>
                    <TableCell className="max-w-xs text-xs">
                      {p.paymentNote || "—"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="space-x-2 text-right whitespace-nowrap">
                      <Button
                        size="sm"
                        disabled={busyId === p.id}
                        onClick={() => void handleDecision(p.id, "APPROVE")}
                      >
                        <Check className="mr-1 size-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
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
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="size-4 text-amber-500" />
              Pending Package Upgrades &amp; Renewals (
              {data.pendingPurchases.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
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
                      <p className="font-medium">{p.schoolName}</p>
                      <p className="text-muted-foreground text-xs">
                        EIIN: {p.schoolEiin} · /{p.schoolSlug}
                      </p>
                      {p.buyerEmail && (
                        <p className="text-muted-foreground text-xs">
                          {p.buyerEmail}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="secondary">{p.planTier}</Badge>
                        <Badge variant="outline">{p.purchaseType}</Badge>
                      </div>
                      <p className="mt-1 font-mono text-xs">
                        ৳{p.amount.toLocaleString()} ({p.billingCycle})
                      </p>
                    </TableCell>
                    <TableCell className="max-w-xs text-xs">
                      {p.paymentNote || "—"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="space-x-2 text-right whitespace-nowrap">
                      <Button
                        size="sm"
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

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent Schools</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link href="/super-admin/schools">View All</Link>
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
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
              {data.recentSchools.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <p className="font-medium">{s.name}</p>
                    <p className="text-muted-foreground text-xs">
                      EIIN: {s.eiin}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/${s.slug}`}
                      className="text-primary inline-flex items-center gap-1 font-mono text-xs hover:underline"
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
                  <TableCell className="text-xs">
                    {s.planTier} (৳{s.monthlyPrice.toLocaleString()})
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {s.studentCount}/{s.maxStudents}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {s.staffCount}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

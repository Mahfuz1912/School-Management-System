"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Building2, Plus, Search, ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface SchoolRow {
  id: string;
  slug: string;
  name: string;
  eiin: string;
  address: string;
  status: "PENDING" | "TRIAL" | "ACTIVE" | "SUSPENDED" | "REJECTED";
  planTier: "TRIAL" | "BASIC" | "PRO" | "ENTERPRISE";
  requestedPlan: string | null;
  billingCycle: string;
  monthlyPrice: number;
  paymentNote: string | null;
  maxStudents: number;
  maxTeachers: number;
  trialEndsAt: string | null;
  isPublicListed: boolean;
  studentCount: number;
  teacherCount: number;
  admin: { id: string; fullName: string | null; googleEmail: string | null } | null;
}

export default function SuperAdminSchoolsPage() {
  const [schools, setSchools] = useState<SchoolRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [openCreate, setOpenCreate] = useState(false);
  const [editingSchool, setEditingSchool] = useState<SchoolRow | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: "",
    eiin: "",
    slug: "",
    address: "",
    planTier: "TRIAL",
    status: "TRIAL",
    maxStudents: "150",
    maxTeachers: "25",
    adminName: "",
    adminEmail: "",
    adminPassword: "",
  });

  const [editForm, setEditForm] = useState({
    status: "ACTIVE",
    planTier: "PRO",
    maxStudents: "500",
    maxTeachers: "50",
    isPublicListed: true,
  });

  const [reloadTick, setReloadTick] = useState(0);

  const fetchSchools = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (statusFilter) params.set("status", statusFilter);

    fetch(`/api/super-admin/schools?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data)) setSchools(data);
      })
      .catch(() => {
        if (!cancelled) toast.error("Failed to fetch schools");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [search, statusFilter, reloadTick]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/super-admin/schools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          eiin: form.eiin,
          slug: form.slug || undefined,
          address: form.address,
          planTier: form.planTier,
          status: form.status,
          maxStudents: Number(form.maxStudents),
          maxTeachers: Number(form.maxTeachers),
          adminName: form.adminName || undefined,
          adminEmail: form.adminEmail,
          adminPassword: form.adminPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create school");
      toast.success(`School "${data.name}" provisioned`);
      setOpenCreate(false);
      setForm({
        name: "",
        eiin: "",
        slug: "",
        address: "",
        planTier: "TRIAL",
        status: "TRIAL",
        maxStudents: "150",
        maxTeachers: "25",
        adminName: "",
        adminEmail: "",
        adminPassword: "",
      });
      void fetchSchools();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSchool) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/super-admin/schools/${editingSchool.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editForm.status,
          planTier: editForm.planTier,
          maxStudents: Number(editForm.maxStudents),
          maxTeachers: Number(editForm.maxTeachers),
          isPublicListed: editForm.isPublicListed,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      toast.success("School updated");
      setEditingSchool(null);
      void fetchSchools();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickApprove = async (id: string, action: "APPROVE" | "REJECT") => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/super-admin/schools/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      toast.success(
        action === "APPROVE" ? "School approved!" : "School rejected",
      );
      void fetchSchools();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Building2 className="size-5" />
          <h1 className="text-2xl font-bold">Manage Tenant Schools</h1>
        </div>

        <Dialog open={openCreate} onOpenChange={setOpenCreate}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="mr-1.5 size-4" />
              Provision School
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Provision New School Tenant</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="space-y-1">
                <Label>School Name</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>EIIN</Label>
                  <Input
                    required
                    value={form.eiin}
                    onChange={(e) => setForm({ ...form, eiin: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>URL Slug (optional)</Label>
                  <Input
                    placeholder="greenwood-high"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Address</Label>
                <Input
                  required
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Plan Tier</Label>
                  <select
                    value={form.planTier}
                    onChange={(e) =>
                      setForm({ ...form, planTier: e.target.value })
                    }
                    className="border-input bg-background h-9 w-full rounded-md border px-2 text-sm"
                  >
                    <option value="TRIAL">TRIAL</option>
                    <option value="BASIC">BASIC</option>
                    <option value="PRO">PRO</option>
                    <option value="ENTERPRISE">ENTERPRISE</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Status</Label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                    className="border-input bg-background h-9 w-full rounded-md border px-2 text-sm"
                  >
                    <option value="TRIAL">TRIAL</option>
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Max Students</Label>
                  <Input
                    type="number"
                    min={10}
                    value={form.maxStudents}
                    onChange={(e) =>
                      setForm({ ...form, maxStudents: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Max Teachers</Label>
                  <Input
                    type="number"
                    min={1}
                    value={form.maxTeachers}
                    onChange={(e) =>
                      setForm({ ...form, maxTeachers: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Admin Name</Label>
                <Input
                  value={form.adminName}
                  onChange={(e) =>
                    setForm({ ...form, adminName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Admin Email</Label>
                <Input
                  type="email"
                  required
                  value={form.adminEmail}
                  onChange={(e) =>
                    setForm({ ...form, adminEmail: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Admin Initial Password (optional if Google OAuth)</Label>
                <Input
                  type="password"
                  minLength={6}
                  value={form.adminPassword}
                  onChange={(e) =>
                    setForm({ ...form, adminPassword: e.target.value })
                  }
                />
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Provisioning..." : "Create School"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Filters</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <div className="relative min-w-56 flex-1">
            <Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
            <Input
              placeholder="Search name, slug, or EIIN..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="TRIAL">TRIAL</option>
            <option value="SUSPENDED">SUSPENDED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="overflow-x-auto pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>School &amp; Admin</TableHead>
                <TableHead>Portal URL</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead className="text-right">Students</TableHead>
                <TableHead className="text-right">Teachers</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-muted-foreground text-center"
                  >
                    Loading...
                  </TableCell>
                </TableRow>
              ) : schools.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-muted-foreground text-center"
                  >
                    No schools found.
                  </TableCell>
                </TableRow>
              ) : (
                schools.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <p className="font-medium">{s.name}</p>
                      <p className="text-muted-foreground text-xs">
                        EIIN: {s.eiin}
                        {s.admin?.googleEmail
                          ? ` · ${s.admin.googleEmail}`
                          : ""}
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
                        variant={
                          s.status === "SUSPENDED" ? "destructive" : "secondary"
                        }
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
                      {s.teacherCount}/{s.maxTeachers}
                    </TableCell>
                    <TableCell className="space-x-1.5 text-right whitespace-nowrap">
                      {s.status === "PENDING" && (
                        <>
                          <Button
                            size="sm"
                            disabled={submitting}
                            onClick={() => void handleQuickApprove(s.id, "APPROVE")}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={submitting}
                            onClick={() => void handleQuickApprove(s.id, "REJECT")}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingSchool(s);
                          setEditForm({
                            status: s.status,
                            planTier: s.planTier,
                            maxStudents: String(s.maxStudents),
                            maxTeachers: String(s.maxTeachers),
                            isPublicListed: s.isPublicListed,
                          });
                        }}
                      >
                        Configure
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={!!editingSchool}
        onOpenChange={(o) => {
          if (!o) setEditingSchool(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configure {editingSchool?.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Status</Label>
                <select
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm({ ...editForm, status: e.target.value })
                  }
                  className="border-input bg-background h-9 w-full rounded-md border px-2 text-sm"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="TRIAL">TRIAL</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Plan Tier</Label>
                <select
                  value={editForm.planTier}
                  onChange={(e) =>
                    setEditForm({ ...editForm, planTier: e.target.value })
                  }
                  className="border-input bg-background h-9 w-full rounded-md border px-2 text-sm"
                >
                  <option value="TRIAL">TRIAL</option>
                  <option value="BASIC">BASIC</option>
                  <option value="PRO">PRO</option>
                  <option value="ENTERPRISE">ENTERPRISE</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Max Students</Label>
                <Input
                  type="number"
                  min={1}
                  value={editForm.maxStudents}
                  onChange={(e) =>
                    setEditForm({ ...editForm, maxStudents: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Max Teachers</Label>
                <Input
                  type="number"
                  min={1}
                  value={editForm.maxTeachers}
                  onChange={(e) =>
                    setEditForm({ ...editForm, maxTeachers: e.target.value })
                  }
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editForm.isPublicListed}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    isPublicListed: e.target.checked,
                  })
                }
              />
              Show in public SaaS school directory
            </label>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Saving..." : "Save Configuration"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

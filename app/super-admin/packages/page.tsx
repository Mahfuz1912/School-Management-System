"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Check,
  Edit3,
  Package,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { PlanTierKey } from "@/lib/plans";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SaasPackageRow {
  id: string;
  tier: PlanTierKey;
  name: string;
  tagline: string;
  monthlyPrice: number;
  yearlyPrice: number;
  maxStudents: number;
  maxTeachers: number;
  badge: string;
  popular: boolean;
  features: string[];
  sortOrder: number;
  isActive: boolean;
}

const EMPTY_FORM = {
  tier: "PRO" as PlanTierKey,
  name: "",
  tagline: "",
  monthlyPrice: "2500",
  yearlyPrice: "25000",
  maxStudents: "1000",
  maxTeachers: "100",
  badge: "Standard",
  popular: false,
  featuresText:
    "Dedicated /your-school Portal\nAttendance, Routine & Results\nPrintable Marksheets & Fee Receipts",
  sortOrder: "0",
  isActive: true,
};

export default function SuperAdminPackagesPage() {
  const [packages, setPackages] = useState<SaasPackageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savingRates, setSavingRates] = useState(false);
  const [perStudentPrice, setPerStudentPrice] = useState("5");
  const [perStaffPrice, setPerStaffPrice] = useState("15");
  const [minMonthlyPrice, setMinMonthlyPrice] = useState("500");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const reloadPackages = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/super-admin/packages")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load packages");
        }
        if (!cancelled) {
          setPackages(data.packages ?? []);
          if (data.customPricing) {
            setPerStudentPrice(String(data.customPricing.perStudentPrice));
            setPerStaffPrice(String(data.customPricing.perStaffPrice));
            setMinMonthlyPrice(String(data.customPricing.minMonthlyPrice));
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : "Failed to load");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      sortOrder: String(packages.length),
    });
    setModalOpen(true);
  };

  const openEditModal = (pkg: SaasPackageRow) => {
    setEditingId(pkg.id);
    setForm({
      tier: pkg.tier,
      name: pkg.name,
      tagline: pkg.tagline,
      monthlyPrice: String(pkg.monthlyPrice),
      yearlyPrice: String(pkg.yearlyPrice),
      maxStudents: String(pkg.maxStudents),
      maxTeachers: String(pkg.maxTeachers),
      badge: pkg.badge,
      popular: pkg.popular,
      featuresText: pkg.features.join("\n"),
      sortOrder: String(pkg.sortOrder),
      isActive: pkg.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const features = form.featuresText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      const payload = {
        tier: form.tier,
        name: form.name,
        tagline: form.tagline,
        monthlyPrice: Number(form.monthlyPrice),
        yearlyPrice: Number(form.yearlyPrice),
        maxStudents: Number(form.maxStudents),
        maxTeachers: Number(form.maxTeachers),
        badge: form.badge,
        popular: form.popular,
        features,
        sortOrder: Number(form.sortOrder),
        isActive: form.isActive,
      };

      const res = await fetch(
        editingId
          ? `/api/super-admin/packages/${editingId}`
          : "/api/super-admin/packages",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save package");
      }

      toast.success(
        editingId ? "Package card updated!" : "New package card created!",
      );
      setModalOpen(false);
      reloadPackages();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRates(true);
    try {
      const res = await fetch("/api/super-admin/packages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          perStudentPrice: Number(perStudentPrice),
          perStaffPrice: Number(perStaffPrice),
          minMonthlyPrice: Number(minMonthlyPrice),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save rates");
      }
      toast.success("Custom Student & Staff rates updated!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save rates");
    } finally {
      setSavingRates(false);
    }
  };

  const handleDelete = async (pkg: SaasPackageRow) => {
    if (!confirm(`Delete "${pkg.name}" pricing card?`)) return;
    try {
      const res = await fetch(`/api/super-admin/packages/${pkg.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete");
      }
      toast.success("Package card deleted");
      reloadPackages();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  };

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-slate-950 p-6 text-white shadow-lg">
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <Badge
              variant="outline"
              className="mb-2 border-amber-400/30 bg-amber-400/10 text-amber-300"
            >
              Pricing Control
            </Badge>
            <h1 className="text-2xl font-extrabold tracking-tight">
              Manage SaaS Pricing Cards
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Add, edit, reorder, highlight, or delete pricing packages shown on
              the landing &amp; pricing pages.
            </p>
          </div>
          <Button
            onClick={openCreateModal}
            className="bg-amber-400 font-semibold text-slate-950 hover:bg-amber-300"
          >
            <Plus className="mr-1.5 size-4" />
            Add Package Card
          </Button>
        </div>
      </section>

      {/* Custom Package Unit Rates (Per Student & Per Staff) */}
      <Card className="rounded-2xl border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-950">
            Custom Package Builder Rates (Per Student &amp; Per Staff)
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <form
            onSubmit={handleSaveRates}
            className="grid items-end gap-4 sm:grid-cols-4"
          >
            <div>
              <Label className="text-xs">Per Student (৳ / month)</Label>
              <Input
                type="number"
                min={1}
                required
                value={perStudentPrice}
                onChange={(e) => setPerStudentPrice(e.target.value)}
                className="mt-1 font-mono"
              />
            </div>
            <div>
              <Label className="text-xs">Per Staff (৳ / month)</Label>
              <Input
                type="number"
                min={1}
                required
                value={perStaffPrice}
                onChange={(e) => setPerStaffPrice(e.target.value)}
                className="mt-1 font-mono"
              />
            </div>
            <div>
              <Label className="text-xs">Minimum Monthly Price (৳)</Label>
              <Input
                type="number"
                min={0}
                required
                value={minMonthlyPrice}
                onChange={(e) => setMinMonthlyPrice(e.target.value)}
                className="mt-1 font-mono"
              />
            </div>
            <Button
              type="submit"
              disabled={savingRates}
              className="bg-slate-950 text-white hover:bg-slate-800"
            >
              {savingRates ? "Saving..." : "Save Custom Rates"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <Card className="rounded-2xl border-slate-200 bg-white">
          <CardContent className="py-12 text-center text-sm text-slate-500">
            Loading pricing cards...
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {packages.map((pkg) => (
            <Card
              key={pkg.id}
              className={`flex flex-col justify-between rounded-2xl ${
                pkg.popular
                  ? "border-amber-400/60 bg-slate-950 text-white shadow-lg"
                  : "border-slate-200 bg-white text-slate-900"
              }`}
            >
              <div>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Package
                          className={`size-4 ${
                            pkg.popular ? "text-amber-400" : "text-slate-700"
                          }`}
                        />
                        <CardTitle className="text-base font-bold">
                          {pkg.name}
                        </CardTitle>
                      </div>
                      <p
                        className={`mt-1 text-xs ${
                          pkg.popular ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        {pkg.tagline}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge
                        className={
                          pkg.popular
                            ? "bg-amber-400 text-slate-950"
                            : "bg-slate-100 text-slate-700"
                        }
                      >
                        {pkg.badge}
                      </Badge>
                      {!pkg.isActive && (
                        <Badge variant="destructive" className="text-[10px]">
                          Hidden
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  <div
                    className={`grid grid-cols-2 gap-2 rounded-xl border p-3 ${
                      pkg.popular
                        ? "border-white/10 bg-white/5"
                        : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <div>
                      <p
                        className={
                          pkg.popular ? "text-slate-400" : "text-slate-500"
                        }
                      >
                        Monthly / Yearly
                      </p>
                      <p className="mt-0.5 font-mono font-bold">
                        ৳{pkg.monthlyPrice.toLocaleString()} / ৳
                        {pkg.yearlyPrice.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p
                        className={
                          pkg.popular ? "text-slate-400" : "text-slate-500"
                        }
                      >
                        Quota
                      </p>
                      <p className="mt-0.5 font-semibold">
                        {pkg.maxStudents.toLocaleString()} St ·{" "}
                        {pkg.maxTeachers.toLocaleString()} Staff
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-1.5">
                    {pkg.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check
                          className={`mt-0.5 size-3.5 shrink-0 ${
                            pkg.popular ? "text-amber-400" : "text-emerald-600"
                          }`}
                        />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-slate-200/20 p-4 pt-3">
                <span
                  className={`font-mono text-[11px] ${
                    pkg.popular ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Tier: {pkg.tier} · Order: {pkg.sortOrder}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className={
                      pkg.popular
                        ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
                        : "border-slate-200"
                    }
                    onClick={() => openEditModal(pkg)}
                  >
                    <Edit3 className="mr-1 size-3.5" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                    onClick={() => void handleDelete(pkg)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Package Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-amber-500" />
              {editingId ? "Edit Pricing Card" : "Create Pricing Card"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Package Name *</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Pro Campus"
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs">System Tier *</Label>
                <select
                  value={form.tier}
                  onChange={(e) =>
                    setForm({ ...form, tier: e.target.value as PlanTierKey })
                  }
                  className="border-input bg-background mt-1 h-9 w-full rounded-md border px-3 text-sm"
                >
                  <option value="TRIAL">TRIAL</option>
                  <option value="BASIC">BASIC</option>
                  <option value="PRO">PRO</option>
                  <option value="ENTERPRISE">ENTERPRISE</option>
                </select>
              </div>
            </div>

            <div>
              <Label className="text-xs">Tagline *</Label>
              <Input
                required
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                placeholder="Built for large high schools & colleges"
                className="mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Monthly Price (৳) *</Label>
                <Input
                  type="number"
                  min={0}
                  required
                  value={form.monthlyPrice}
                  onChange={(e) =>
                    setForm({ ...form, monthlyPrice: e.target.value })
                  }
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs">Yearly Price (৳) *</Label>
                <Input
                  type="number"
                  min={0}
                  required
                  value={form.yearlyPrice}
                  onChange={(e) =>
                    setForm({ ...form, yearlyPrice: e.target.value })
                  }
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Max Students *</Label>
                <Input
                  type="number"
                  min={1}
                  required
                  value={form.maxStudents}
                  onChange={(e) =>
                    setForm({ ...form, maxStudents: e.target.value })
                  }
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs">Max Staff / Teachers *</Label>
                <Input
                  type="number"
                  min={1}
                  required
                  value={form.maxTeachers}
                  onChange={(e) =>
                    setForm({ ...form, maxTeachers: e.target.value })
                  }
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Badge Label *</Label>
                <Input
                  required
                  value={form.badge}
                  onChange={(e) => setForm({ ...form, badge: e.target.value })}
                  placeholder="Most Popular"
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs">Display Order</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.sortOrder}
                  onChange={(e) =>
                    setForm({ ...form, sortOrder: e.target.value })
                  }
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs">Features (one per line)</Label>
              <textarea
                rows={4}
                value={form.featuresText}
                onChange={(e) =>
                  setForm({ ...form, featuresText: e.target.value })
                }
                className="border-input bg-background mt-1 w-full rounded-md border p-2.5 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs">
              <label className="flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={form.popular}
                  onChange={(e) =>
                    setForm({ ...form, popular: e.target.checked })
                  }
                />
                Mark as Featured / Most Popular
              </label>
              <label className="flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })
                  }
                />
                Visible on Public Pricing
              </label>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Update Card" : "Create Card"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

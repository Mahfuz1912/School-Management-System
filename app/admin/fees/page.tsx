"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Plus, Wallet, CheckCircle2, Trash2, Printer, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ClassOption {
  id: string;
  name: string;
}

interface SectionOption {
  id: string;
  name: string;
  classId: string;
}

interface FeeInvoiceItem {
  id: string;
  title: string;
  amount: number;
  dueDate: string;
  status: "PENDING" | "PAID";
  paidAt: string | null;
  receiptNo: string | null;
  paymentMethod: string | null;
  remarks: string | null;
  student: {
    id: string;
    studentIdNumber: string;
    fullName: string;
    class: { name: string };
    section: { name: string };
  };
  collectedByUser: {
    fullName: string | null;
    googleEmail: string | null;
  } | null;
}

interface SchoolInfo {
  name: string;
  eiin: string;
  address: string;
}

export default function AdminFeesPage() {
  const [invoices, setInvoices] = useState<FeeInvoiceItem[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [school, setSchool] = useState<SchoolInfo | null>(null);
  const [summary, setSummary] = useState({
    totalCollected: 0,
    paidCount: 0,
    totalPending: 0,
    pendingCount: 0,
  });

  const [statusFilter, setStatusFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);

  // Create invoice dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [mode, setMode] = useState<"CLASS" | "SINGLE">("CLASS");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState(() =>
    new Date().toISOString().split("T")[0],
  );
  const [studentIdInput, setStudentIdInput] = useState("");
  const [formClassId, setFormClassId] = useState("");
  const [formSectionId, setFormSectionId] = useState("");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  // Mark paid dialog
  const [payTarget, setPayTarget] = useState<FeeInvoiceItem | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("Cash");

  // Receipt dialog
  const [receiptTarget, setReceiptTarget] = useState<FeeInvoiceItem | null>(
    null,
  );

  const fetchFees = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: page.toString(), limit: "20" });
      if (statusFilter) params.set("status", statusFilter);
      if (classFilter) params.set("classId", classFilter);
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/admin/fees?${params}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setInvoices(data.data ?? []);
      setTotalPages(data.totalPages ?? 0);
      setSummary(
        data.summary ?? {
          totalCollected: 0,
          paidCount: 0,
          totalPending: 0,
          pendingCount: 0,
        },
      );
      setClasses(data.classes ?? []);
      setSections(data.sections ?? []);
      setSchool(data.school ?? null);
    } catch {
      toast.error("Failed to load fee invoices");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, classFilter, search]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: page.toString(), limit: "20" });
    if (statusFilter) params.set("status", statusFilter);
    if (classFilter) params.set("classId", classFilter);
    if (search.trim()) params.set("search", search.trim());
    fetch(`/api/admin/fees?${params}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error())))
      .then((data) => {
        if (cancelled) return;
        setInvoices(data.data ?? []);
        setTotalPages(data.totalPages ?? 0);
        setSummary(
          data.summary ?? {
            totalCollected: 0,
            paidCount: 0,
            totalPending: 0,
            pendingCount: 0,
          },
        );
        setClasses(data.classes ?? []);
        setSections(data.sections ?? []);
        setSchool(data.school ?? null);
      })
      .catch(() => {
        if (!cancelled) toast.error("Failed to load fee invoices");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, statusFilter, classFilter, search]);

  const handleCreate = async () => {
    const amt = parseFloat(amount);
    if (!title.trim() || Number.isNaN(amt) || amt <= 0 || !dueDate) {
      toast.error("Title, valid amount, and due date are required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          title: title.trim(),
          amount: amt,
          dueDate,
          studentId: mode === "SINGLE" ? studentIdInput.trim() : undefined,
          classId: mode === "CLASS" ? formClassId : undefined,
          sectionId:
            mode === "CLASS" && formSectionId ? formSectionId : undefined,
          remarks: remarks.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create invoice");
      toast.success(`Created ${data.count} fee invoice(s)`);
      setCreateOpen(false);
      setTitle("");
      setAmount("");
      setStudentIdInput("");
      setRemarks("");
      fetchFees();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to create");
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!payTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/fees/${payTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "PAID", paymentMethod }),
      });
      if (!res.ok) throw new Error();
      toast.success("Payment recorded & receipt generated");
      setPayTarget(null);
      fetchFees();
    } catch {
      toast.error("Failed to record payment");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/fees/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("Invoice deleted");
      fetchFees();
    } catch {
      toast.error("Failed to delete invoice");
    }
  };

  const filteredSections = sections.filter((s) => s.classId === formClassId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Wallet className="size-6" />
          <div>
            <h1 className="text-2xl font-bold">Fees &amp; Payments</h1>
            <p className="text-muted-foreground text-sm">
              Generate student fee invoices, record payments, and print receipts.
            </p>
          </div>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-1 size-4" />
          Generate Fee Invoice
        </Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-muted-foreground text-xs">
              Total Collected ({summary.paidCount} invoices)
            </p>
            <p className="text-2xl font-bold text-emerald-600">
              {summary.totalCollected.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-muted-foreground text-xs">
              Total Pending ({summary.pendingCount} invoices)
            </p>
            <p className="text-2xl font-bold text-amber-600">
              {summary.totalPending.toLocaleString()}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Search student name or ID..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="max-w-xs"
        />
        <select
          value={classFilter}
          onChange={(e) => {
            setClassFilter(e.target.value);
            setPage(1);
          }}
          className="border-input bg-background h-10 rounded-md border px-3 text-sm"
        >
          <option value="">All Classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="border-input bg-background h-10 rounded-md border px-3 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="PAID">Paid</option>
        </select>
      </div>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fee Invoices</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {loading ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              Loading...
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Receipt</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="text-muted-foreground text-center"
                    >
                      No fee invoices found
                    </TableCell>
                  </TableRow>
                ) : (
                  invoices.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell>
                        <p className="font-medium">{inv.student.fullName}</p>
                        <p className="text-muted-foreground font-mono text-xs">
                          {inv.student.studentIdNumber}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs">
                        {inv.student.class.name} ({inv.student.section.name})
                      </TableCell>
                      <TableCell>{inv.title}</TableCell>
                      <TableCell className="text-right font-mono font-medium">
                        {inv.amount.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-xs">
                        {new Date(inv.dueDate).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            inv.status === "PAID" ? "default" : "secondary"
                          }
                          className={
                            inv.status === "PAID"
                              ? "bg-emerald-600"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
                          }
                        >
                          {inv.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {inv.receiptNo ?? "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {inv.status === "PENDING" ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setPayTarget(inv);
                                setPaymentMethod("Cash");
                              }}
                            >
                              <CheckCircle2 className="mr-1 size-3.5" />
                              Mark Paid
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setReceiptTarget(inv)}
                            >
                              <Receipt className="mr-1 size-3.5" />
                              Receipt
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive size-8"
                            onClick={() => handleDelete(inv.id)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="text-muted-foreground text-sm">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Generate Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generate Fee Invoice</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={mode === "CLASS" ? "default" : "outline"}
                onClick={() => setMode("CLASS")}
              >
                Whole Class / Section
              </Button>
              <Button
                type="button"
                variant={mode === "SINGLE" ? "default" : "outline"}
                onClick={() => setMode("SINGLE")}
              >
                Single Student
              </Button>
            </div>

            {mode === "CLASS" ? (
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={formClassId}
                  onChange={(e) => {
                    setFormClassId(e.target.value);
                    setFormSectionId("");
                  }}
                  className="border-input bg-background h-10 rounded-md border px-3 text-sm"
                >
                  <option value="">Select Class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={formSectionId}
                  onChange={(e) => setFormSectionId(e.target.value)}
                  disabled={!formClassId}
                  className="border-input bg-background h-10 rounded-md border px-3 text-sm disabled:opacity-50"
                >
                  <option value="">All Sections</option>
                  {filteredSections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <Input
                placeholder="Student ID Number (e.g. STU-2026-0001)"
                value={studentIdInput}
                onChange={(e) => setStudentIdInput(e.target.value)}
              />
            )}

            <Input
              placeholder="Title (e.g. Tuition Fee - December 2026)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                min="1"
                placeholder="Amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <Input
              placeholder="Remarks (optional)"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={saving}>
              {saving ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Mark Paid Dialog */}
      <Dialog
        open={!!payTarget}
        onOpenChange={(o) => {
          if (!o) setPayTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Fee Payment</DialogTitle>
          </DialogHeader>
          {payTarget && (
            <div className="space-y-3 text-sm">
              <p>
                Student:{" "}
                <span className="font-semibold">
                  {payTarget.student.fullName}
                </span>{" "}
                ({payTarget.student.studentIdNumber})
              </p>
              <p>
                Fee: <span className="font-medium">{payTarget.title}</span> —{" "}
                <span className="font-bold">
                  {payTarget.amount.toLocaleString()}
                </span>
              </p>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="border-input bg-background h-10 w-full rounded-md border px-3 text-sm"
              >
                <option value="Cash">Cash</option>
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleMarkPaid} disabled={saving}>
              {saving ? "Saving..." : "Confirm Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Printable Receipt Dialog */}
      <Dialog
        open={!!receiptTarget}
        onOpenChange={(o) => {
          if (!o) setReceiptTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader className="print:hidden">
            <DialogTitle>Payment Receipt</DialogTitle>
          </DialogHeader>
          {receiptTarget && (
            <div className="space-y-4 rounded-lg border p-6 text-sm">
              <div className="border-b pb-3 text-center">
                <h3 className="text-lg font-bold">
                  {school?.name ?? "School Management System"}
                </h3>
                {school?.eiin && (
                  <p className="text-muted-foreground text-xs">
                    EIIN: {school.eiin} | {school.address}
                  </p>
                )}
                <p className="mt-1 font-semibold uppercase tracking-wide">
                  Official Fee Receipt
                </p>
              </div>
              <div className="space-y-1.5">
                <p>
                  <span className="text-muted-foreground">Receipt No: </span>
                  <span className="font-mono font-semibold">
                    {receiptTarget.receiptNo}
                  </span>
                </p>
                <p>
                  <span className="text-muted-foreground">Student: </span>
                  <span className="font-medium">
                    {receiptTarget.student.fullName} (
                    {receiptTarget.student.studentIdNumber})
                  </span>
                </p>
                <p>
                  <span className="text-muted-foreground">Class: </span>
                  {receiptTarget.student.class.name} (
                  {receiptTarget.student.section.name})
                </p>
                <p>
                  <span className="text-muted-foreground">Fee Title: </span>
                  {receiptTarget.title}
                </p>
                <p>
                  <span className="text-muted-foreground">Amount Paid: </span>
                  <span className="font-bold">
                    {receiptTarget.amount.toLocaleString()}
                  </span>
                </p>
                <p>
                  <span className="text-muted-foreground">Method: </span>
                  {receiptTarget.paymentMethod ?? "Cash"}
                </p>
                <p>
                  <span className="text-muted-foreground">Paid On: </span>
                  {receiptTarget.paidAt
                    ? new Date(receiptTarget.paidAt).toLocaleString()
                    : "—"}
                </p>
              </div>
              <div className="flex justify-end pt-2 print:hidden">
                <Button size="sm" onClick={() => window.print()}>
                  <Printer className="mr-1 size-4" />
                  Print Receipt
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

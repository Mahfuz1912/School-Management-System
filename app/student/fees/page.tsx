"use client";

import { useState, useEffect } from "react";
import { Wallet, Printer, Receipt } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface FeeInvoice {
  id: string;
  title: string;
  amount: number;
  dueDate: string;
  status: "PENDING" | "PAID";
  paidAt: string | null;
  receiptNo: string | null;
  paymentMethod: string | null;
}

interface FeesData {
  student: {
    fullName: string;
    studentIdNumber: string;
    className: string;
    sectionName: string;
  };
  school: {
    name: string;
    eiin: string;
    address: string;
  } | null;
  summary: {
    totalPaid: number;
    totalPending: number;
  };
  invoices: FeeInvoice[];
}

export default function StudentFeesPage() {
  const [data, setData] = useState<FeesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [receiptTarget, setReceiptTarget] = useState<FeeInvoice | null>(null);

  useEffect(() => {
    fetch("/api/student/fees")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="text-muted-foreground flex items-center justify-center py-20 text-sm">
        Loading fees...
      </div>
    );
  }

  if (!data) {
    return (
      <p className="text-muted-foreground py-20 text-center text-sm">
        Failed to load fee information.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Wallet className="size-5" />
        <h1 className="text-2xl font-bold">My Fees &amp; Receipts</h1>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-muted-foreground text-xs">Total Paid</p>
            <p className="text-2xl font-bold text-emerald-600">
              {data.summary.totalPaid.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-muted-foreground text-xs">Pending Due</p>
            <p className="text-2xl font-bold text-amber-600">
              {data.summary.totalPending.toLocaleString()}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fee History</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Receipt</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.invoices.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-muted-foreground text-center"
                  >
                    No fee invoices issued yet.
                  </TableCell>
                </TableRow>
              ) : (
                data.invoices.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-medium">{inv.title}</TableCell>
                    <TableCell className="text-right font-mono">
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
                      {inv.status === "PAID" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setReceiptTarget(inv)}
                        >
                          <Receipt className="mr-1 size-3.5" />
                          View Receipt
                        </Button>
                      ) : (
                        <span className="text-muted-foreground text-xs">
                          Pay at school office
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={!!receiptTarget}
        onOpenChange={(o) => {
          if (!o) setReceiptTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader className="print:hidden">
            <DialogTitle>Fee Receipt</DialogTitle>
          </DialogHeader>
          {receiptTarget && (
            <div className="space-y-4 rounded-lg border p-6 text-sm">
              <div className="border-b pb-3 text-center">
                <h3 className="text-lg font-bold">
                  {data.school?.name ?? "School Management System"}
                </h3>
                {data.school?.eiin && (
                  <p className="text-muted-foreground text-xs">
                    EIIN: {data.school.eiin} | {data.school.address}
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
                  {data.student.fullName} ({data.student.studentIdNumber})
                </p>
                <p>
                  <span className="text-muted-foreground">Class: </span>
                  {data.student.className} ({data.student.sectionName})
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

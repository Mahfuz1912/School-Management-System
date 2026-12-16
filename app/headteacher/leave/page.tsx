"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Check, X } from "lucide-react";
import { toast } from "sonner";

interface Teacher {
  id: string;
  fullName?: string | null;
  googleEmail: string | null;
  role: string;
}

interface LeaveApplication {
  id: string;
  teacherId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  teacher: Teacher;
}

interface LeaveResponse {
  applications: LeaveApplication[];
  teacherLeaveDays: Record<string, number>;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function statusColor(status: string) {
  if (status === "APPROVED") return "bg-green-100 text-green-800";
  if (status === "REJECTED") return "bg-red-100 text-red-800";
  return "bg-yellow-100 text-yellow-800";
}

export default function LeaveManagementPage() {
  const [data, setData] = useState<LeaveResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "PENDING" | "APPROVED" | "REJECTED"
  >("ALL");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedApp, setSelectedApp] = useState<LeaveApplication | null>(null);
  const [action, setAction] = useState<"APPROVED" | "REJECTED">("APPROVED");
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      const res = await fetch("/api/headteacher/leave");
      if (!res.ok) throw new Error("Failed to fetch leave data");
      const json: LeaveResponse = await res.json();
      setData(json);
    } catch {
      toast.error("Failed to load leave data");
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!cancelled) await fetchData();
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openDialog = (app: LeaveApplication, act: "APPROVED" | "REJECTED") => {
    setSelectedApp(app);
    setAction(act);
    setDialogOpen(true);
  };

  const confirmAction = async () => {
    if (!selectedApp) return;
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/headteacher/leave/${selectedApp.id}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: action }),
        },
      );
      if (!res.ok) throw new Error("Action failed");
      toast.success(`Leave application ${action.toLowerCase()}`);
      setDialogOpen(false);
      setSelectedApp(null);
      await fetchData();
    } catch {
      toast.error("Failed to update leave application");
    } finally {
      setSubmitting(false);
    }
  };

  const applications = data?.applications ?? [];
  const filteredApplications =
    statusFilter === "ALL"
      ? applications
      : applications.filter((a) => a.status === statusFilter);
  const leaveDays = data?.teacherLeaveDays ?? {};

  const teachers = applications.reduce<Record<string, Teacher>>((acc, app) => {
    if (!acc[app.teacherId]) acc[app.teacherId] = app.teacher;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Leave Management</h1>

      <Card>
        <CardHeader>
          <CardTitle>Leave Summary</CardTitle>
          <CardDescription>
            Leave days used by each teacher this year
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Teacher</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Days Taken</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.values(teachers).map((t) => (
                <TableRow key={t.id}>
                  <TableCell>
                    <p className="font-medium">
                      {t.fullName || t.googleEmail || "—"}
                    </p>
                    {t.fullName && t.googleEmail && (
                      <p className="text-muted-foreground text-xs">
                        {t.googleEmail}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{t.role}</Badge>
                  </TableCell>
                  <TableCell>{leaveDays[t.id] ?? 0}</TableCell>
                </TableRow>
              ))}
              {Object.keys(teachers).length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={3}
                    className="text-muted-foreground text-center"
                  >
                    No teachers found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Leave Applications</CardTitle>
            <CardDescription>Review and manage leave requests</CardDescription>
          </div>
          <div className="flex flex-wrap gap-1">
            {(["ALL", "PENDING", "APPROVED", "REJECTED"] as const).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? "default" : "outline"}
                onClick={() => setStatusFilter(st)}
              >
                {st}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Teacher</TableHead>
                <TableHead>Start Date</TableHead>
                <TableHead>End Date</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredApplications.map((app) => (
                <TableRow key={app.id}>
                  <TableCell>
                    {app.teacher.fullName || app.teacher.googleEmail || "—"}
                  </TableCell>
                  <TableCell>{formatDate(app.startDate)}</TableCell>
                  <TableCell>{formatDate(app.endDate)}</TableCell>
                  <TableCell
                    className="max-w-[200px] truncate"
                    title={app.reason}
                  >
                    {app.reason}
                  </TableCell>
                  <TableCell>
                    <Badge className={statusColor(app.status)}>
                      {app.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {app.status === "PENDING" && (
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-green-300 text-green-600 hover:bg-green-50"
                          onClick={() => openDialog(app, "APPROVED")}
                        >
                          <Check className="mr-1 h-4 w-4" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-300 text-red-600 hover:bg-red-50"
                          onClick={() => openDialog(app, "REJECTED")}
                        >
                          <X className="mr-1 h-4 w-4" />
                          Reject
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {filteredApplications.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-muted-foreground text-center"
                  >
                    No leave applications found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {action === "APPROVED" ? "Approve Leave?" : "Reject Leave?"}
            </DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            Are you sure you want to {action.toLowerCase()} the leave
            application
            {selectedApp?.teacher.googleEmail
              ? ` from ${selectedApp.teacher.googleEmail}`
              : ""}
            ?
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              variant={action === "APPROVED" ? "default" : "destructive"}
              onClick={confirmAction}
              disabled={submitting}
            >
              {action === "APPROVED" ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

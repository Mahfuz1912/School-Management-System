"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import {
  Baby,
  BarChart3,
  ClipboardCheck,
  Wallet,
  CalendarDays,
  Printer,
  Receipt,
  User as UserIcon,
  Bell,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatRoutineTime } from "@/lib/utils";

interface ChildSummary {
  id: string;
  studentIdNumber: string;
  fullName: string;
  photoUrl: string | null;
  fatherName: string | null;
  motherName: string | null;
  bloodGroup: string | null;
  className: string;
  sectionName: string;
  admissionYear: number;
}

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

interface RoutineDay {
  day: string;
  dayOfWeek: number;
  periods: {
    id: string;
    startTime: string;
    endTime: string;
    subject: string;
    teacher: string;
  }[];
}

interface ChildDetails {
  student: {
    id: string;
    studentIdNumber: string;
    fullName: string;
    photoUrl: string | null;
    fatherName: string | null;
    motherName: string | null;
    bloodGroup: string | null;
    guardianPhoneNumber: string;
    admissionYear: number;
    className: string;
    sectionName: string;
  };
  school: {
    name: string;
    eiin: string;
    address: string;
  } | null;
  exams: {
    examId: string;
    examName: string;
    examDate: string;
    subjects: {
      subjectName: string;
      marksObtained: number;
      totalMarks: number;
      percentage: number;
      grade: string;
    }[];
    totalObtained: number;
    totalPossible: number;
    overallPercentage: number;
    overallGrade: string;
    overallGpa: number | null;
    gradeSystemType: string;
  }[];
  attendance: {
    month: string;
    present: number;
    absent: number;
    late: number;
    total: number;
    rate: number | null;
    records: {
      date: string;
      status: string;
    }[];
  };
  fees: {
    totalPaid: number;
    totalPending: number;
    invoices: FeeInvoice[];
  };
  routine: RoutineDay[];
}

function getMonthOptions() {
  const now = new Date();
  const months: { value: string; label: string }[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1),
    );
    const value = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    months.push({ value, label });
  }
  return months;
}

function getStatusColor(status: string): string {
  switch (status) {
    case "PRESENT":
      return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200";
    case "ABSENT":
      return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
    case "LATE":
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export default function ParentDashboardPage() {
  const [children, setChildren] = useState<ChildSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  const [details, setDetails] = useState<ChildDetails | null>(null);
  const [loadedKey, setLoadedKey] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [receiptTarget, setReceiptTarget] = useState<FeeInvoice | null>(null);

  const months = getMonthOptions();
  const currentMonthIdx = months.findIndex((m) => m.value === selectedMonth);
  const requestKey = selectedId ? `${selectedId}:${selectedMonth}` : "";

  useEffect(() => {
    let cancelled = false;
    fetch("/api/parent/students")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        const list: ChildSummary[] = data?.students ?? [];
        setChildren(list);
        if (list.length > 0) setSelectedId(list[0].id);
      })
      .catch(() => {
        if (!cancelled) toast.error("Failed to load children");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    const key = `${selectedId}:${selectedMonth}`;
    const params = new URLSearchParams({ month: selectedMonth });

    fetch(`/api/parent/student/${selectedId}?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled) {
          setDetails(data);
          setLoadedKey(key);
        }
      })
      .catch(() => {
        if (!cancelled) {
          toast.error("Failed to load student details");
          setLoadedKey(key);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, selectedMonth]);

  const loadingDetails = requestKey !== "" && loadedKey !== requestKey;

  if (loading) {
    return (
      <div className="text-muted-foreground flex items-center justify-center py-20 text-sm">
        Loading...
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Baby className="text-muted-foreground mx-auto mb-3 size-8" />
          <p className="text-muted-foreground text-sm">
            No students are linked to your phone number yet.
          </p>
        </CardContent>
      </Card>
    );
  }

  const todayDayOfWeek = new Date().getDay();
  const todayRoutine = details?.routine.find(
    (d) => d.dayOfWeek === todayDayOfWeek,
  );
  const latestExam = details?.exams[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold">Parent Dashboard</h1>
          <p className="text-muted-foreground text-sm">
            Monitor attendance, published exam results, class routine, and fee
            payments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/parent/notices">
              <Bell className="mr-1.5 size-4" />
              School Notices
              <ArrowRight className="ml-1 size-3.5" />
            </Link>
          </Button>
          {children.length > 1 && (
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            >
              {children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.className} - {c.sectionName})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Child selector cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 print:hidden">
        {children.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedId(c.id)}
            className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
              c.id === selectedId
                ? "border-primary bg-primary/5"
                : "hover:bg-muted/50"
            }`}
          >
            {c.photoUrl ? (
              <Image
                src={c.photoUrl}
                alt={c.fullName}
                width={44}
                height={44}
                className="size-11 shrink-0 rounded-full border object-cover"
              />
            ) : (
              <div className="bg-muted flex size-11 shrink-0 items-center justify-center rounded-full">
                <UserIcon className="text-muted-foreground size-5" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate font-semibold">{c.fullName}</p>
              <p className="text-muted-foreground truncate text-xs">
                {c.className} ({c.sectionName}) · {c.studentIdNumber}
              </p>
            </div>
          </button>
        ))}
      </div>

      {loadingDetails || !details ? (
        <p className="text-muted-foreground py-8 text-center text-sm">
          Loading student progress...
        </p>
      ) : (
        <div className="space-y-6">
          {/* Student Profile Summary Banner */}
          <Card>
            <CardContent className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                {details.student.photoUrl ? (
                  <Image
                    src={details.student.photoUrl}
                    alt={details.student.fullName}
                    width={64}
                    height={64}
                    className="size-16 shrink-0 rounded-full border object-cover"
                  />
                ) : (
                  <div className="bg-muted flex size-16 shrink-0 items-center justify-center rounded-full">
                    <UserIcon className="text-muted-foreground size-7" />
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-bold">
                    {details.student.fullName}
                  </h2>
                  <p className="text-muted-foreground text-sm">
                    ID: {details.student.studentIdNumber} · Class{" "}
                    {details.student.className} ({details.student.sectionName})
                  </p>
                  <div className="text-muted-foreground mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    {details.student.fatherName && (
                      <span>Father: {details.student.fatherName}</span>
                    )}
                    {details.student.motherName && (
                      <span>Mother: {details.student.motherName}</span>
                    )}
                    {details.student.bloodGroup && (
                      <span>Blood: {details.student.bloodGroup}</span>
                    )}
                    <span>Admission: {details.student.admissionYear}</span>
                  </div>
                </div>
              </div>
              <Badge variant="outline" className="w-fit font-mono text-xs">
                Guardian: {details.student.guardianPhoneNumber}
              </Badge>
            </CardContent>
          </Card>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 print:hidden">
            <Card>
              <CardContent className="pt-5">
                <p className="text-muted-foreground text-xs">
                  Monthly Attendance
                </p>
                <p className="mt-1 text-2xl font-bold">
                  {details.attendance.rate !== null
                    ? `${details.attendance.rate}%`
                    : "—"}
                </p>
                <p className="text-muted-foreground text-xs">
                  {details.attendance.present + details.attendance.late}/
                  {details.attendance.total} days
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-muted-foreground text-xs">Latest Result</p>
                <p className="mt-1 text-2xl font-bold">
                  {latestExam
                    ? latestExam.overallGpa !== null
                      ? `${latestExam.overallGrade} (${latestExam.overallGpa.toFixed(2)})`
                      : latestExam.overallGrade
                    : "—"}
                </p>
                <p className="text-muted-foreground truncate text-xs">
                  {latestExam
                    ? `${latestExam.examName} · ${latestExam.overallPercentage}%`
                    : "No published exam"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-muted-foreground text-xs">Pending Fees</p>
                <p className="mt-1 text-2xl font-bold text-amber-600">
                  {details.fees.totalPending.toLocaleString()}
                </p>
                <p className="text-muted-foreground text-xs">
                  Paid: {details.fees.totalPaid.toLocaleString()}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-muted-foreground text-xs">
                  Today&apos;s Classes
                </p>
                <p className="mt-1 text-2xl font-bold">
                  {todayRoutine?.periods.length ?? 0}
                </p>
                <p className="text-muted-foreground text-xs">
                  {todayRoutine?.day ?? "Today"}
                </p>
              </CardContent>
            </Card>
          </div>

          <Tabs defaultValue="results" className="space-y-4">
            <TabsList className="flex-wrap print:hidden">
              <TabsTrigger value="results" className="gap-1.5">
                <BarChart3 className="size-4" />
                Exam Results
              </TabsTrigger>
              <TabsTrigger value="attendance" className="gap-1.5">
                <ClipboardCheck className="size-4" />
                Attendance
              </TabsTrigger>
              <TabsTrigger value="fees" className="gap-1.5">
                <Wallet className="size-4" />
                Fees &amp; Receipts
              </TabsTrigger>
              <TabsTrigger value="routine" className="gap-1.5">
                <CalendarDays className="size-4" />
                Class Routine
              </TabsTrigger>
            </TabsList>

            {/* Tab 1: Exam Results */}
            <TabsContent value="results">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <BarChart3 className="size-4" />
                    Published Exam Results
                  </CardTitle>
                  {details.exams.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="print:hidden"
                      onClick={() => window.print()}
                    >
                      <Printer className="mr-1.5 size-4" />
                      Print Report Card
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  {details.exams.length === 0 ? (
                    <p className="text-muted-foreground py-6 text-center text-sm">
                      No published exam results yet.
                    </p>
                  ) : (
                    details.exams.map((exam) => (
                      <div key={exam.examId} className="rounded-lg border p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold">{exam.examName}</p>
                            <p className="text-muted-foreground text-xs">
                              {new Date(exam.examDate).toLocaleDateString(
                                "en-US",
                                { timeZone: "UTC" },
                              )}
                            </p>
                          </div>
                          <Badge>
                            {exam.overallGrade}
                            {exam.overallGpa !== null
                              ? ` (${exam.gradeSystemType}: ${exam.overallGpa.toFixed(2)})`
                              : ""}{" "}
                            — {exam.overallPercentage}%
                          </Badge>
                        </div>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Subject</TableHead>
                              <TableHead className="text-right">
                                Marks
                              </TableHead>
                              <TableHead className="text-right">
                                Grade
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {exam.subjects.map((sub) => (
                              <TableRow key={sub.subjectName}>
                                <TableCell>{sub.subjectName}</TableCell>
                                <TableCell className="text-right font-mono text-xs">
                                  {sub.marksObtained}/{sub.totalMarks} (
                                  {sub.percentage}%)
                                </TableCell>
                                <TableCell className="text-right">
                                  <Badge variant="secondary">{sub.grade}</Badge>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab 2: Attendance */}
            <TabsContent value="attendance" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-medium">
                  Monthly Attendance Breakdown
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    disabled={currentMonthIdx >= months.length - 1}
                    onClick={() => {
                      const next = months[currentMonthIdx + 1];
                      if (next) setSelectedMonth(next.value);
                    }}
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  <Select
                    value={selectedMonth}
                    onValueChange={setSelectedMonth}
                  >
                    <SelectTrigger className="w-44">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {months.map((m) => (
                        <SelectItem key={m.value} value={m.value}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    size="icon"
                    disabled={currentMonthIdx <= 0}
                    onClick={() => {
                      const prev = months[currentMonthIdx - 1];
                      if (prev) setSelectedMonth(prev.value);
                    }}
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Card>
                  <CardContent className="pt-4 text-center">
                    <p className="text-2xl font-bold text-emerald-600">
                      {details.attendance.present}
                    </p>
                    <p className="text-muted-foreground text-xs">Present</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4 text-center">
                    <p className="text-2xl font-bold text-red-600">
                      {details.attendance.absent}
                    </p>
                    <p className="text-muted-foreground text-xs">Absent</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4 text-center">
                    <p className="text-2xl font-bold text-amber-600">
                      {details.attendance.late}
                    </p>
                    <p className="text-muted-foreground text-xs">Late</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4 text-center">
                    <p className="text-2xl font-bold">
                      {details.attendance.rate !== null
                        ? `${details.attendance.rate}%`
                        : "0%"}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      Attendance Rate
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Daily Records</CardTitle>
                </CardHeader>
                <CardContent>
                  {details.attendance.records.length === 0 ? (
                    <p className="text-muted-foreground py-8 text-center text-sm">
                      No attendance records for this month.
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead className="text-right">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {details.attendance.records.map((r) => (
                          <TableRow key={r.date}>
                            <TableCell className="font-medium">
                              {new Date(r.date).toLocaleDateString("en-US", {
                                weekday: "short",
                                month: "short",
                                day: "numeric",
                                timeZone: "UTC",
                              })}
                            </TableCell>
                            <TableCell className="text-right">
                              <span
                                className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${getStatusColor(r.status)}`}
                              >
                                {r.status}
                              </span>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab 3: Fees & Receipts */}
            <TabsContent value="fees" className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Card>
                  <CardContent className="pt-4">
                    <p className="text-muted-foreground text-xs">Total Paid</p>
                    <p className="text-2xl font-bold text-emerald-600">
                      {details.fees.totalPaid.toLocaleString()}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <p className="text-muted-foreground text-xs">Pending Due</p>
                    <p className="text-2xl font-bold text-amber-600">
                      {details.fees.totalPending.toLocaleString()}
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
                      {details.fees.invoices.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={6}
                            className="text-muted-foreground text-center"
                          >
                            No fee invoices issued yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        details.fees.invoices.map((inv) => (
                          <TableRow key={inv.id}>
                            <TableCell className="font-medium">
                              {inv.title}
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {inv.amount.toLocaleString()}
                            </TableCell>
                            <TableCell className="text-xs">
                              {new Date(inv.dueDate).toLocaleDateString(
                                "en-US",
                                { timeZone: "UTC" },
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  inv.status === "PAID"
                                    ? "default"
                                    : "secondary"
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
            </TabsContent>

            {/* Tab 4: Class Routine */}
            <TabsContent value="routine">
              <div className="space-y-4">
                {details.routine.every((d) => d.periods.length === 0) ? (
                  <Card>
                    <CardContent className="py-12 text-center">
                      <p className="text-muted-foreground text-sm">
                        No class routine published for {details.student.className}{" "}
                        ({details.student.sectionName}).
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  details.routine
                    .filter((d) => d.periods.length > 0)
                    .map((dayObj) => (
                      <Card key={dayObj.dayOfWeek}>
                        <CardHeader className="pb-3">
                          <CardTitle className="flex items-center gap-2 text-base">
                            {dayObj.day}
                            {dayObj.dayOfWeek === todayDayOfWeek && (
                              <Badge variant="default" className="text-xs">
                                Today
                              </Badge>
                            )}
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-2">
                            {dayObj.periods.map((p) => (
                              <div
                                key={p.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
                              >
                                <div>
                                  <p className="font-medium">{p.subject}</p>
                                  <p className="text-muted-foreground text-xs">
                                    Teacher: {p.teacher}
                                  </p>
                                </div>
                                <Badge variant="outline" className="text-xs">
                                  {formatRoutineTime(p.startTime)} –{" "}
                                  {formatRoutineTime(p.endTime)}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    ))
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      )}

      {/* Fee Receipt Dialog */}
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
          {receiptTarget && details && (
            <div className="space-y-4 rounded-lg border p-6 text-sm">
              <div className="border-b pb-3 text-center">
                <h3 className="text-lg font-bold">
                  {details.school?.name ?? "School Management System"}
                </h3>
                {details.school?.eiin && (
                  <p className="text-muted-foreground text-xs">
                    EIIN: {details.school.eiin} | {details.school.address}
                  </p>
                )}
                <p className="mt-1 font-semibold tracking-wide uppercase">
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
                  {details.student.fullName} ({details.student.studentIdNumber})
                </p>
                <p>
                  <span className="text-muted-foreground">Class: </span>
                  {details.student.className} ({details.student.sectionName})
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

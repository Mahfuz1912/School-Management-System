"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ClipboardCheck, ChevronLeft, ChevronRight } from "lucide-react";

interface AttendanceSummary {
  present: number;
  absent: number;
  late: number;
  total: number;
  totalSchoolDays: number;
}

interface AttendanceRecord {
  date: string;
  status: string;
}

interface AttendanceData {
  month: string;
  summary: AttendanceSummary;
  records: AttendanceRecord[];
}

function getMonthOptions() {
  const now = new Date();
  const months: { value: string; label: string }[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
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

export default function StudentAttendancePage() {
  const [data, setData] = useState<AttendanceData | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const months = getMonthOptions();

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (selectedMonth) params.set("month", selectedMonth);

    fetch(`/api/student/attendance?${params.toString()}`)
      .then((res) => res.json())
      .then((d) => {
        if (cancelled) return;
        if (d.error) setError(d.error);
        else setData(d);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError("Failed to load attendance");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedMonth]);

  const currentIdx = months.findIndex((m) => m.value === selectedMonth);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <ClipboardCheck className="size-5" />
        <h1 className="text-2xl font-bold">My Attendance</h1>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          disabled={currentIdx >= months.length - 1}
          onClick={() => {
            const next = months[currentIdx + 1];
            if (next) setSelectedMonth(next.value);
          }}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <Select value={selectedMonth} onValueChange={setSelectedMonth}>
          <SelectTrigger className="w-48">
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
          disabled={currentIdx <= 0}
          onClick={() => {
            const prev = months[currentIdx - 1];
            if (prev) setSelectedMonth(prev.value);
          }}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
          Loading attendance...
        </div>
      ) : error ? (
        <div className="text-destructive text-center py-20 text-sm">
          {error}
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Card>
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-bold text-emerald-600">
                  {data.summary.present}
                </p>
                <p className="text-muted-foreground text-xs">Present</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-bold text-red-600">
                  {data.summary.absent}
                </p>
                <p className="text-muted-foreground text-xs">Absent</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-bold text-yellow-600">
                  {data.summary.late}
                </p>
                <p className="text-muted-foreground text-xs">Late</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-bold">
                  {data.summary.total > 0
                    ? Math.round(
                        ((data.summary.present + data.summary.late) /
                          data.summary.total) *
                          100,
                      )
                    : 0}
                  %
                </p>
                <p className="text-muted-foreground text-xs">
                  Attendance Rate ({data.summary.totalSchoolDays} school day
                  {data.summary.totalSchoolDays === 1 ? "" : "s"})
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Daily Records</CardTitle>
            </CardHeader>
            <CardContent>
              {data.records.length === 0 ? (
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
                    {data.records.map((r) => (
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
        </>
      ) : null}
    </div>
  );
}

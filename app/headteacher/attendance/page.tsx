"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Users, UserCheck, UserX, TrendingUp, Download } from "lucide-react";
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

interface DayStats {
  present: number;
  absent: number;
  late: number;
  total: number;
  percentage: number;
}

interface TeacherStats {
  present: number;
  absent: number;
  late: number;
  total: number;
}

interface TrendEntry {
  date: string;
  percentage: number;
  present: number;
  absent: number;
  late: number;
  total: number;
}

interface DashboardData {
  today: DayStats;
  totalStudents: number;
  teacherToday: TeacherStats;
  avgAttendance: number;
  trend: TrendEntry[];
}

function formatDate(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function percentColor(pct: number) {
  if (pct >= 80) return "text-green-600";
  if (pct >= 60) return "text-yellow-600";
  return "text-red-600";
}

function barColor(pct: number) {
  if (pct >= 80) return "bg-green-500";
  if (pct >= 60) return "bg-yellow-500";
  return "bg-red-500";
}

export default function AttendanceDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(
          `/api/headteacher/attendance/dashboard?days=${days}`,
        );
        if (!res.ok) throw new Error();
        const json: DashboardData = await res.json();
        if (!cancelled) setData(json);
      } catch {
        toast.error("Failed to load attendance dashboard");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [days]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground text-sm">Loading...</p>
      </div>
    );
  }

  if (!data) return null;

  const sorted = [...data.trend].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

  const handleExportCsv = () => {
    if (sorted.length === 0) return;
    const headers = ["Date", "Present", "Absent", "Late", "Total", "Percentage"];
    const rows = sorted.map((r) => [
      r.date,
      r.present,
      r.absent,
      r.late,
      r.total,
      `${r.percentage.toFixed(1)}%`,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-trend-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Attendance Dashboard</h1>
        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(parseInt(e.target.value, 10))}
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
          >
            <option value={7}>Last 7 Days</option>
            <option value={14}>Last 14 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="mr-1 size-4" />
            Export CSV
          </Button>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Today&apos;s Summary</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader>
              <CardDescription>Total Students</CardDescription>
              <CardTitle className="flex items-center gap-2 text-2xl">
                <Users className="text-muted-foreground size-5" />
                {data.totalStudents}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Present Today</CardDescription>
              <CardTitle className="flex items-center gap-2 text-2xl">
                <UserCheck className="size-5 text-green-600" />
                {data.today.present}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Absent Today</CardDescription>
              <CardTitle className="flex items-center gap-2 text-2xl">
                <UserX className="size-5 text-red-600" />
                {data.today.absent}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Attendance %</CardDescription>
              <CardTitle className="flex items-center gap-2 text-2xl">
                <TrendingUp className="size-5 text-blue-600" />
                {data.today.percentage.toFixed(1)}%
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Teacher Attendance Today</h2>
        <div className="flex flex-wrap gap-4">
          <Card className="min-w-[140px]">
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Present</p>
              <p className="text-2xl font-bold text-green-600">
                {data.teacherToday.present}
              </p>
            </CardContent>
          </Card>
          <Card className="min-w-[140px]">
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Absent</p>
              <p className="text-2xl font-bold text-red-600">
                {data.teacherToday.absent}
              </p>
            </CardContent>
          </Card>
          <Card className="min-w-[140px]">
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Late</p>
              <p className="text-2xl font-bold text-yellow-600">
                {data.teacherToday.late}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Monthly Average</h2>
        <Card className="max-w-xs">
          <CardContent className="pt-4">
            <p className="text-muted-foreground text-xs">Average Attendance</p>
            <p
              className={`text-3xl font-bold ${percentColor(data.avgAttendance)}`}
            >
              {data.avgAttendance.toFixed(1)}%
            </p>
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">
          Daily Trend (Last {days} Days)
        </h2>
        <Card>
          <CardContent className="pt-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Present</TableHead>
                  <TableHead>Absent</TableHead>
                  <TableHead>Late</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Attendance %</TableHead>
                  <TableHead className="w-40"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="text-muted-foreground text-center"
                    >
                      No trend data available
                    </TableCell>
                  </TableRow>
                ) : (
                  sorted.map((row) => (
                    <TableRow key={row.date}>
                      <TableCell className="font-medium">
                        {formatDate(row.date)}
                      </TableCell>
                      <TableCell>{row.present}</TableCell>
                      <TableCell>{row.absent}</TableCell>
                      <TableCell>{row.late}</TableCell>
                      <TableCell>{row.total}</TableCell>
                      <TableCell className={percentColor(row.percentage)}>
                        {row.percentage.toFixed(1)}%
                      </TableCell>
                      <TableCell>
                        <div className="bg-muted h-3 w-full overflow-hidden rounded-full">
                          <div
                            className={`h-full rounded-full ${barColor(row.percentage)}`}
                            style={{
                              width: `${Math.min(row.percentage, 100)}%`,
                            }}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

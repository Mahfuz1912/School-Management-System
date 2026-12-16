"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

interface Assignment {
  id: string;
  subject: { id: string; name: string };
  class: { id: string; name: string };
  section: { id: string; name: string };
}

type AttendanceStatus = "PRESENT" | "LATE" | "ABSENT";

interface StudentRow {
  studentId: string;
  fullName: string;
  studentIdNumber: string;
  classRoll: number | null;
  status: AttendanceStatus;
}

export default function AttendancePage() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [date, setDate] = useState(() => {
    const d = new Date();
    return d.toISOString().split("T")[0];
  });
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchingStudents, setFetchingStudents] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/teacher/assignments")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error())))
      .then((data: Assignment[]) => {
        if (!cancelled) setAssignments(data);
      })
      .catch(() => {
        if (!cancelled) toast.error("Failed to load assignments");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const combos = assignments.reduce<
    {
      classId: string;
      className: string;
      sectionId: string;
      sectionName: string;
    }[]
  >((acc, a) => {
    const key = `${a.class.id}-${a.section.id}`;
    if (!acc.some((c) => `${c.classId}-${c.sectionId}` === key)) {
      acc.push({
        classId: a.class.id,
        className: a.class.name,
        sectionId: a.section.id,
        sectionName: a.section.name,
      });
    }
    return acc;
  }, []);

  const fetchStudents = async (
    classId: string,
    sectionId: string,
    d: string,
  ) => {
    setFetchingStudents(true);
    try {
      const params = new URLSearchParams({ classId, sectionId, date: d });
      const res = await fetch(`/api/teacher/attendance?${params}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setStudents(
        data.students.map(
          (s: {
            studentId: string;
            fullName: string;
            studentIdNumber: string;
            classRoll: number | null;
            status: AttendanceStatus | null;
          }) => ({
            studentId: s.studentId,
            fullName: s.fullName,
            studentIdNumber: s.studentIdNumber,
            classRoll: s.classRoll,
            status: s.status ?? "ABSENT",
          }),
        ),
      );
    } catch {
      toast.error("Failed to load students");
    } finally {
      setFetchingStudents(false);
    }
  };

  const handleComboChange = (value: string) => {
    const [classId, sectionId] = value.split("|");
    setSelectedClassId(classId ?? "");
    setSelectedSectionId(sectionId ?? "");
    if (classId && sectionId) {
      void fetchStudents(classId, sectionId, date);
    } else {
      setStudents([]);
    }
  };

  const handleDateChange = (newDate: string) => {
    setDate(newDate);
    if (selectedClassId && selectedSectionId) {
      void fetchStudents(selectedClassId, selectedSectionId, newDate);
    }
  };

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setStudents((prev) =>
      prev.map((s) => (s.studentId === studentId ? { ...s, status } : s)),
    );
  };

  const markAll = (status: AttendanceStatus) => {
    setStudents((prev) => prev.map((s) => ({ ...s, status })));
  };

  const handleSubmit = async () => {
    if (students.length === 0) {
      toast.error("No students loaded");
      return;
    }

    const entries = students.map((s) => ({
      studentId: s.studentId,
      status: s.status,
    }));

    setSaving(true);
    try {
      const res = await fetch("/api/teacher/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, entries }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success(`Attendance saved for ${entries.length} students`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground text-sm">Loading assignments...</p>
      </div>
    );
  }

  if (combos.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Student Attendance</h1>
        <p className="text-muted-foreground text-sm">
          You have no class assignments. Contact an admin.
        </p>
      </div>
    );
  }

  const presentCount = students.filter((s) => s.status === "PRESENT").length;
  const lateCount = students.filter((s) => s.status === "LATE").length;
  const absentCount = students.filter((s) => s.status === "ABSENT").length;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Student Attendance</h1>

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1">
          <label className="text-muted-foreground block text-sm font-medium">
            Class &amp; Section
          </label>
          <select
            value={
              selectedClassId && selectedSectionId
                ? `${selectedClassId}|${selectedSectionId}`
                : ""
            }
            onChange={(e) => handleComboChange(e.target.value)}
            className="border-input bg-background rounded-md border px-3 py-2 text-sm"
          >
            <option value="">Select class &amp; section</option>
            {combos.map((c) => (
              <option
                key={`${c.classId}-${c.sectionId}`}
                value={`${c.classId}|${c.sectionId}`}
              >
                {c.className} — {c.sectionName}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-muted-foreground block text-sm font-medium">
            Date
          </label>
          <Input
            type="date"
            value={date}
            onChange={(e) => handleDateChange(e.target.value)}
            className="w-44"
          />
        </div>
        {students.length > 0 && (
          <Button onClick={handleSubmit} disabled={saving}>
            {saving ? "Saving..." : "Save Attendance"}
          </Button>
        )}
      </div>

      {fetchingStudents && (
        <p className="text-muted-foreground text-sm">Loading students...</p>
      )}

      {students.length > 0 && !fetchingStudents && (
        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span>{students.length} students</span>
                <Badge className="bg-emerald-600">{presentCount} present</Badge>
                <Badge className="bg-amber-500 text-white">
                  {lateCount} late
                </Badge>
                <Badge variant="destructive">{absentCount} absent</Badge>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => markAll("PRESENT")}
                >
                  All Present
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => markAll("ABSENT")}
                >
                  All Absent
                </Button>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Roll</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student) => (
                  <TableRow key={student.studentId}>
                    <TableCell>
                      <Badge variant="outline">
                        {student.classRoll ?? "—"}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {student.fullName}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        {(["PRESENT", "LATE", "ABSENT"] as const).map((st) => (
                          <Button
                            key={st}
                            type="button"
                            size="sm"
                            variant={
                              student.status === st ? "default" : "outline"
                            }
                            className={
                              student.status === st
                                ? st === "PRESENT"
                                  ? "bg-emerald-600 hover:bg-emerald-700"
                                  : st === "LATE"
                                    ? "bg-amber-500 hover:bg-amber-600"
                                    : "bg-red-600 hover:bg-red-700"
                                : ""
                            }
                            onClick={() =>
                              setStudentStatus(student.studentId, st)
                            }
                          >
                            {st.charAt(0) + st.slice(1).toLowerCase()}
                          </Button>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

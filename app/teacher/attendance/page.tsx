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
import { Checkbox } from "@/components/ui/checkbox";

interface Assignment {
  id: string;
  subject: { id: string; name: string };
  class: { id: string; name: string };
  section: { id: string; name: string };
}

interface StudentRow {
  studentId: string;
  fullName: string;
  studentIdNumber: string;
  classRoll: number | null;
  present: boolean;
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
    async function init() {
      const res = await fetch("/api/teacher/assignments");
      if (!res.ok || cancelled) return;
      const data: Assignment[] = await res.json();
      setAssignments(data);
      setLoading(false);
    }
    init();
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
            status: string | null;
          }) => ({
            studentId: s.studentId,
            fullName: s.fullName,
            studentIdNumber: s.studentIdNumber,
            classRoll: s.classRoll,
            present: s.status === "PRESENT",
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
    setSelectedClassId(classId);
    setSelectedSectionId(sectionId);
    if (classId && sectionId) {
      fetchStudents(classId, sectionId, date);
    } else {
      setStudents([]);
    }
  };

  const handleDateChange = (newDate: string) => {
    setDate(newDate);
    if (selectedClassId && selectedSectionId) {
      fetchStudents(selectedClassId, selectedSectionId, newDate);
    }
  };

  const togglePresent = (studentId: string) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.studentId === studentId ? { ...s, present: !s.present } : s,
      ),
    );
  };

  const markAllPresent = () => {
    setStudents((prev) => prev.map((s) => ({ ...s, present: true })));
  };

  const markAllAbsent = () => {
    setStudents((prev) => prev.map((s) => ({ ...s, present: false })));
  };

  const handleSubmit = async () => {
    if (students.length === 0) {
      toast.error("No students loaded");
      return;
    }

    const entries = students.map((s) => ({
      studentId: s.studentId,
      status: s.present ? ("PRESENT" as const) : ("ABSENT" as const),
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

  const presentCount = students.filter((s) => s.present).length;
  const absentCount = students.length - presentCount;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Student Attendance</h1>

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1">
          <label className="text-muted-foreground text-sm font-medium">
            Class & Section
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
            <option value="">Select class & section</option>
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
          <label className="text-muted-foreground text-sm font-medium">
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
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span>{students.length} students</span>
                <Badge variant="default">{presentCount} present</Badge>
                <Badge variant="destructive">{absentCount} absent</Badge>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={markAllPresent}>
                  All Present
                </Button>
                <Button variant="outline" size="sm" onClick={markAllAbsent}>
                  All Absent
                </Button>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Roll</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="w-24 text-center">Present</TableHead>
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
                    <TableCell className="text-center">
                      <Checkbox
                        checked={student.present}
                        onCheckedChange={() => togglePresent(student.studentId)}
                      />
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

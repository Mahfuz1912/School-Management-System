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

interface Exam {
  id: string;
  name: string;
  date: string;
  classId: string;
  className: string;
  examType: string | null;
  marksEntered: string[];
}

interface SubjectOption {
  id: string;
  name: string;
}

interface Combo {
  classId: string;
  sectionId: string;
  sectionName: string;
  subjectId: string;
}

interface StudentRow {
  studentId: string;
  fullName: string;
  studentIdNumber: string;
  classRoll: number | null;
  marksObtained: number | null;
  totalMarks: number;
  examMarkId: string | null;
}

export default function ExamMarksPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [combos, setCombos] = useState<Combo[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [bulkTotalMarks, setBulkTotalMarks] = useState("100");
  const [fetching, setFetching] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const res = await fetch("/api/teacher/exams");
        if (cancelled) return;
        if (!res.ok) {
          toast.error("Failed to load exam data");
          setLoading(false);
          return;
        }
        const data = await res.json();
        setExams(data.exams ?? []);
        setSubjects(data.subjects ?? []);
        setCombos(data.combos ?? []);
      } catch {
        if (!cancelled) toast.error("Failed to load exam data");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedExam = exams.find((e) => e.id === selectedExamId);
  const defaultClassId = selectedExam?.classId ?? "";

  const filteredCombos = defaultClassId
    ? combos.filter((c) => c.classId === defaultClassId)
    : combos;

  const filteredSubjects = subjects.filter((s) =>
    filteredCombos.some((c) => c.subjectId === s.id),
  );

  const filteredSections = [
    ...new Map(
      filteredCombos.map((c) => [c.sectionId, { id: c.sectionId, name: c.sectionName }]),
    ).values(),
  ];

  const handleLoad = async () => {
    if (!selectedExamId || !selectedSubjectId || !selectedSectionId) {
      toast.error("Select exam, subject, and section");
      return;
    }
    setFetching(true);
    try {
      const params = new URLSearchParams({
        examId: selectedExamId,
        subjectId: selectedSubjectId,
        sectionId: selectedSectionId,
      });
      const res = await fetch(`/api/teacher/exam-marks?${params}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      const data = await res.json();
      setStudents(data.students);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load");
      setStudents([]);
    } finally {
      setFetching(false);
    }
  };

  const updateMark = (
    studentId: string,
    field: "marksObtained" | "totalMarks",
    value: number,
  ) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.studentId === studentId ? { ...s, [field]: value } : s,
      ),
    );
  };

  const applyBulkTotalMarks = () => {
    const val = parseFloat(bulkTotalMarks);
    if (Number.isNaN(val) || val < 1) {
      toast.error("Enter a valid total marks value");
      return;
    }
    setStudents((prev) => prev.map((s) => ({ ...s, totalMarks: val })));
  };

  const handleSubmit = async () => {
    const entries = students.map((s) => ({
      studentId: s.studentId,
      marksObtained: s.marksObtained ?? 0,
      totalMarks: s.totalMarks,
    }));

    if (entries.length === 0) {
      toast.error("No students to save marks for");
      return;
    }

    for (const e of entries) {
      if (e.marksObtained < 0 || e.marksObtained > e.totalMarks) {
        toast.error(`Invalid marks: ${e.marksObtained}/${e.totalMarks}`);
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/teacher/exam-marks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examId: selectedExamId,
          subjectId: selectedSubjectId,
          sectionId: selectedSectionId,
          entries,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success(`Marks saved for ${entries.length} students`);
      await handleLoad();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground text-sm">Loading...</p>
      </div>
    );
  }

  const savedCount = students.filter((s) => s.examMarkId).length;
  const totalStudents = students.length;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Exam Marks Entry</h1>

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1">
          <label className="text-muted-foreground text-sm font-medium">
            Exam
          </label>
          <select
            value={selectedExamId}
            onChange={(e) => {
              setSelectedExamId(e.target.value);
              setSelectedSectionId("");
              setSelectedSubjectId("");
              setStudents([]);
            }}
            className="border-input bg-background rounded-md border px-3 py-2 text-sm"
          >
            <option value="">Select exam</option>
            {exams.map((exam) => (
              <option key={exam.id} value={exam.id}>
                {exam.name} ({exam.className}){exam.examType ? ` — ${exam.examType}` : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-muted-foreground text-sm font-medium">
            Subject
          </label>
          <select
            value={selectedSubjectId}
            onChange={(e) => {
              setSelectedSubjectId(e.target.value);
              setStudents([]);
            }}
            className="border-input bg-background rounded-md border px-3 py-2 text-sm"
          >
            <option value="">Select subject</option>
            {filteredSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-muted-foreground text-sm font-medium">
            Section
          </label>
          <select
            value={selectedSectionId}
            onChange={(e) => {
              setSelectedSectionId(e.target.value);
              setStudents([]);
            }}
            className="border-input bg-background rounded-md border px-3 py-2 text-sm"
          >
            <option value="">Select section</option>
            {filteredSections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <Button
          onClick={handleLoad}
          disabled={
            fetching ||
            !selectedExamId ||
            !selectedSubjectId ||
            !selectedSectionId
          }
        >
          {fetching ? "Loading..." : "Load Students"}
        </Button>
      </div>

      {students.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-3">
              <span>Marks — {selectedExam?.name}</span>
              {selectedExam?.examType && (
                <Badge variant="secondary">{selectedExam.examType}</Badge>
              )}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <Input
                  type="number"
                  min={1}
                  value={bulkTotalMarks}
                  onChange={(e) => setBulkTotalMarks(e.target.value)}
                  className="h-8 w-20"
                  title="Total marks"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={applyBulkTotalMarks}
                >
                  Apply Full Marks
                </Button>
              </div>
              <Badge variant="outline">
                {savedCount}/{totalStudents} saved
              </Badge>
              <Button onClick={handleSubmit} disabled={saving}>
                {saving ? "Saving..." : "Save All Marks"}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Roll</TableHead>
                  <TableHead>Student ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="w-28">Marks Obtained</TableHead>
                  <TableHead className="w-28">Total Marks</TableHead>
                  <TableHead className="w-24 text-center">Status</TableHead>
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
                    <TableCell>
                      <Badge variant="outline">{student.studentIdNumber}</Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {student.fullName}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        max={student.totalMarks}
                        step="0.5"
                        value={student.marksObtained ?? ""}
                        onChange={(e) =>
                          updateMark(
                            student.studentId,
                            "marksObtained",
                            parseFloat(e.target.value) || 0,
                          )
                        }
                        className="h-9"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={1}
                        step="1"
                        value={student.totalMarks}
                        onChange={(e) =>
                          updateMark(
                            student.studentId,
                            "totalMarks",
                            parseFloat(e.target.value) || 100,
                          )
                        }
                        className="h-9"
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      {student.examMarkId ? (
                        <Badge variant="secondary">Saved</Badge>
                      ) : (
                        <Badge variant="outline">New</Badge>
                      )}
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

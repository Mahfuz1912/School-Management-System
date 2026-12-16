"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Award, Download, Printer, Search, FileText, Globe, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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

interface ClassOption {
  id: string;
  name: string;
}

interface SectionOption {
  id: string;
  name: string;
  classId: string;
}

interface ExamOption {
  id: string;
  name: string;
  date: string;
  classId: string;
  isPublished: boolean;
  class: { id: string; name: string };
  examType: { id: string; name: string } | null;
}

interface SchoolInfo {
  name: string;
  eiin: string;
  address: string;
  principalName: string | null;
}

interface GradeSystemOption {
  id: string;
  type: string;
}

interface SubjectColumn {
  id: string;
  name: string;
}

interface ResultRow {
  studentId: string;
  studentIdNumber: string;
  fullName: string;
  classRoll: number | null;
  subjectCells: Record<
    string,
    {
      marksObtained: number | null;
      totalMarks: number | null;
      grade: string | null;
    }
  >;
  totalObtained: number;
  totalPossible: number;
  overallPercentage: number;
  overallGrade: string;
  overallGpa: number | null;
  passed: boolean;
  hasMarks: boolean;
  meritRank: number | null;
}

export default function ResultMakingPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [exams, setExams] = useState<ExamOption[]>([]);
  const [gradeSystems, setGradeSystems] = useState<GradeSystemOption[]>([]);
  const [school, setSchool] = useState<SchoolInfo | null>(null);
  const [selectedExam, setSelectedExam] = useState<ExamOption | null>(null);

  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [examId, setExamId] = useState("");
  const [gradeSystemId, setGradeSystemId] = useState("");

  const [subjects, setSubjects] = useState<SubjectColumn[]>([]);
  const [results, setResults] = useState<ResultRow[]>([]);
  const [activeSystemType, setActiveSystemType] = useState("GPA");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [marksheetStudent, setMarksheetStudent] = useState<ResultRow | null>(null);

  useEffect(() => {
    fetch("/api/admin/result-making")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setClasses(data.classes ?? []);
        setSections(data.sections ?? []);
        setExams(data.exams ?? []);
        setGradeSystems(data.gradeSystems ?? []);
        if (data.activeGradeSystem?.id) {
          setGradeSystemId(data.activeGradeSystem.id);
        }
      })
      .catch(() => toast.error("Failed to load result metadata"))
      .finally(() => setLoading(false));
  }, []);

  const filteredSections = sections.filter((s) => s.classId === classId);
  const filteredExams = exams.filter((e) => e.classId === classId);

  const handleGenerate = useCallback(async () => {
    if (!classId || !sectionId || !examId) {
      toast.error("Select class, section, and exam");
      return;
    }
    setGenerating(true);
    try {
      const params = new URLSearchParams({ classId, sectionId, examId });
      if (gradeSystemId) params.set("gradeSystemId", gradeSystemId);
      const res = await fetch(`/api/admin/result-making?${params}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setSubjects(data.subjects ?? []);
      setResults(data.results ?? []);
      setActiveSystemType(data.activeGradeSystem?.type ?? "GPA");
      setSelectedExam(data.selectedExam ?? null);
      setSchool(data.school ?? null);
    } catch {
      toast.error("Failed to generate tabulation sheet");
    } finally {
      setGenerating(false);
    }
  }, [classId, sectionId, examId, gradeSystemId]);

  const handleTogglePublish = async () => {
    if (!selectedExam) return;
    try {
      const nextState = !selectedExam.isPublished;
      const res = await fetch("/api/admin/exams", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selectedExam.id, isPublished: nextState }),
      });
      if (!res.ok) throw new Error();
      setSelectedExam({ ...selectedExam, isPublished: nextState });
      setExams((prev) =>
        prev.map((e) =>
          e.id === selectedExam.id ? { ...e, isPublished: nextState } : e,
        ),
      );
      toast.success(
        nextState
          ? "Exam results published to students & parents!"
          : "Exam moved to Draft (hidden from students & parents).",
      );
    } catch {
      toast.error("Failed to update publish status");
    }
  };

  const handleExportCsv = () => {
    if (results.length === 0) return;
    const headers = [
      "Roll",
      "Student ID",
      "Name",
      ...subjects.map((s) => `${s.name} Marks`),
      "Total Obtained",
      "Total Possible",
      "Percentage",
      "Grade",
      ...(activeSystemType !== "TOTAL_MARK" ? [activeSystemType] : []),
      "Status",
      "Merit Rank",
    ];
    const lines = results.map((r) => [
      r.classRoll ?? "",
      r.studentIdNumber,
      `"${r.fullName.replace(/"/g, '""')}"`,
      ...subjects.map((s) => {
        const cell = r.subjectCells[s.id];
        return cell?.marksObtained !== null && cell?.marksObtained !== undefined
          ? `${cell.marksObtained}/${cell.totalMarks} (${cell.grade})`
          : "-";
      }),
      r.totalObtained,
      r.totalPossible,
      `${r.overallPercentage}%`,
      r.overallGrade,
      ...(activeSystemType !== "TOTAL_MARK"
        ? [r.overallGpa !== null ? r.overallGpa.toFixed(2) : "-"]
        : []),
      !r.hasMarks ? "Pending" : r.passed ? "Pass" : "Fail",
      r.meritRank ?? "-",
    ]);
    const csv = [headers.join(","), ...lines.map((l) => l.join(","))].join(
      "\n",
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tabulation-sheet.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const passedCount = results.filter((r) => r.hasMarks && r.passed).length;
  const failedCount = results.filter((r) => r.hasMarks && !r.passed).length;
  const pendingCount = results.filter((r) => !r.hasMarks).length;
  const activeClassName = classes.find((c) => c.id === classId)?.name ?? "";
  const activeSectionName =
    sections.find((s) => s.id === sectionId)?.name ?? "";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Award className="size-6" />
          <div>
            <h1 className="text-2xl font-bold">Result Making & Tabulation</h1>
            <p className="text-muted-foreground text-sm">
              Generate class tabulation sheets, publish exam results, and print
              individual report cards.
            </p>
          </div>
        </div>
        {results.length > 0 && (
          <div className="flex flex-wrap gap-2 print:hidden">
            {selectedExam && (
              <Button
                variant={selectedExam.isPublished ? "outline" : "default"}
                size="sm"
                onClick={handleTogglePublish}
              >
                {selectedExam.isPublished ? (
                  <>
                    <EyeOff className="mr-1 size-4" />
                    Unpublish (Draft)
                  </>
                ) : (
                  <>
                    <Globe className="mr-1 size-4" />
                    Publish Results
                  </>
                )}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              <Download className="mr-1 size-4" />
              Export CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="mr-1 size-4" />
              Print Sheet
            </Button>
          </div>
        )}
      </div>

      {/* Filters */}
      <Card className="print:hidden">
        <CardContent className="pt-6">
          {loading ? (
            <p className="text-muted-foreground text-sm">Loading...</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <select
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value);
                  setSectionId("");
                  setExamId("");
                  setResults([]);
                  setSelectedExam(null);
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
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
                disabled={!classId}
                className="border-input bg-background h-10 rounded-md border px-3 text-sm disabled:opacity-50"
              >
                <option value="">Select Section</option>
                {filteredSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                value={examId}
                onChange={(e) => setExamId(e.target.value)}
                disabled={!classId}
                className="border-input bg-background h-10 rounded-md border px-3 text-sm disabled:opacity-50"
              >
                <option value="">Select Exam</option>
                {filteredExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                    {ex.examType ? ` (${ex.examType.name})` : ""}
                    {!ex.isPublished ? " [Draft]" : ""}
                  </option>
                ))}
              </select>

              <select
                value={gradeSystemId}
                onChange={(e) => setGradeSystemId(e.target.value)}
                className="border-input bg-background h-10 rounded-md border px-3 text-sm"
              >
                {gradeSystems.length === 0 ? (
                  <option value="">Default GPA Scale</option>
                ) : (
                  gradeSystems.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.type}
                    </option>
                  ))
                )}
              </select>

              <Button
                onClick={handleGenerate}
                disabled={generating || !classId || !sectionId || !examId}
                className="h-10"
              >
                <Search className="mr-1 size-4" />
                {generating ? "Generating..." : "Generate Results"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary Cards */}
      {results.length > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Card>
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Total Students</p>
              <p className="text-2xl font-bold">{results.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Passed</p>
              <p className="text-2xl font-bold text-emerald-600">
                {passedCount}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Failed</p>
              <p className="text-2xl font-bold text-red-600">{failedCount}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Marks Pending</p>
              <p className="text-2xl font-bold text-amber-600">
                {pendingCount}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tabulation Table */}
      {results.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">
              Class Tabulation Sheet — {activeClassName} ({activeSectionName})
            </CardTitle>
            {selectedExam && (
              <Badge
                variant={selectedExam.isPublished ? "default" : "secondary"}
                className={selectedExam.isPublished ? "bg-emerald-600" : ""}
              >
                {selectedExam.isPublished ? "Published" : "Draft"}
              </Badge>
            )}
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Roll</TableHead>
                  <TableHead>ID</TableHead>
                  <TableHead>Student Name</TableHead>
                  {subjects.map((sub) => (
                    <TableHead key={sub.id} className="text-center">
                      {sub.name}
                    </TableHead>
                  ))}
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">%</TableHead>
                  <TableHead className="text-center">Grade</TableHead>
                  {activeSystemType !== "TOTAL_MARK" && (
                    <TableHead className="text-right">
                      {activeSystemType}
                    </TableHead>
                  )}
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-center">Rank</TableHead>
                  <TableHead className="text-right print:hidden">
                    Marksheet
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((r) => (
                  <TableRow key={r.studentId}>
                    <TableCell className="font-mono text-xs">
                      {r.classRoll ?? "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {r.studentIdNumber}
                    </TableCell>
                    <TableCell className="font-medium whitespace-nowrap">
                      {r.fullName}
                    </TableCell>
                    {subjects.map((sub) => {
                      const cell = r.subjectCells[sub.id];
                      return (
                        <TableCell
                          key={sub.id}
                          className="text-center font-mono text-xs whitespace-nowrap"
                        >
                          {cell?.marksObtained !== null &&
                          cell?.marksObtained !== undefined ? (
                            <span>
                              {cell.marksObtained}/{cell.totalMarks}{" "}
                              <span className="text-muted-foreground">
                                ({cell.grade})
                              </span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      );
                    })}
                    <TableCell className="text-right font-mono text-xs">
                      {r.hasMarks
                        ? `${r.totalObtained}/${r.totalPossible}`
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right text-xs">
                      {r.hasMarks ? `${r.overallPercentage}%` : "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant={
                          r.overallGrade === "F" ? "destructive" : "secondary"
                        }
                      >
                        {r.overallGrade}
                      </Badge>
                    </TableCell>
                    {activeSystemType !== "TOTAL_MARK" && (
                      <TableCell className="text-right font-mono text-xs">
                        {r.overallGpa !== null ? r.overallGpa.toFixed(2) : "—"}
                      </TableCell>
                    )}
                    <TableCell className="text-center">
                      {!r.hasMarks ? (
                        <Badge variant="outline">Pending</Badge>
                      ) : r.passed ? (
                        <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">
                          Pass
                        </Badge>
                      ) : (
                        <Badge variant="destructive">Fail</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-center font-semibold">
                      {r.meritRank ? `#${r.meritRank}` : "—"}
                    </TableCell>
                    <TableCell className="text-right print:hidden">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={!r.hasMarks}
                        onClick={() => setMarksheetStudent(r)}
                      >
                        <FileText className="mr-1 size-3.5" />
                        Card
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Printable Student Report Card Modal */}
      <Dialog
        open={!!marksheetStudent}
        onOpenChange={(o) => {
          if (!o) setMarksheetStudent(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader className="print:hidden">
            <DialogTitle>Academic Transcript / Marksheet</DialogTitle>
          </DialogHeader>
          {marksheetStudent && (
            <div className="space-y-4 border rounded-lg p-6">
              <div className="border-b pb-4 text-center">
                <h2 className="text-xl font-bold">
                  {school?.name ?? "School Management System"}
                </h2>
                {school?.eiin && (
                  <p className="text-muted-foreground text-xs">
                    EIIN: {school.eiin} | {school.address}
                  </p>
                )}
                <p className="mt-2 text-sm font-semibold uppercase tracking-wide">
                  Academic Report Card — {selectedExam?.name}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Student Name: </span>
                  <span className="font-medium">
                    {marksheetStudent.fullName}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Student ID: </span>
                  <span className="font-mono">
                    {marksheetStudent.studentIdNumber}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Class: </span>
                  <span>
                    {activeClassName} ({activeSectionName})
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Roll / Merit: </span>
                  <span>
                    Roll {marksheetStudent.classRoll ?? "—"} |{" "}
                    {marksheetStudent.meritRank
                      ? `Rank #${marksheetStudent.meritRank}`
                      : "Unranked"}
                  </span>
                </div>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead className="text-right">Obtained</TableHead>
                    <TableHead className="text-right">Full Marks</TableHead>
                    <TableHead className="text-right">Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subjects.map((sub) => {
                    const cell = marksheetStudent.subjectCells[sub.id];
                    if (
                      cell?.marksObtained === null ||
                      cell?.marksObtained === undefined
                    )
                      return null;
                    return (
                      <TableRow key={sub.id}>
                        <TableCell>{sub.name}</TableCell>
                        <TableCell className="text-right font-mono">
                          {cell.marksObtained}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {cell.totalMarks}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {cell.grade}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  <TableRow className="font-semibold">
                    <TableCell>Total</TableCell>
                    <TableCell className="text-right font-mono">
                      {marksheetStudent.totalObtained}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {marksheetStudent.totalPossible}
                    </TableCell>
                    <TableCell className="text-right">
                      {marksheetStudent.overallGrade}
                      {marksheetStudent.overallGpa !== null
                        ? ` (${activeSystemType}: ${marksheetStudent.overallGpa.toFixed(2)})`
                        : ""}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>

              <div className="flex justify-between pt-8 text-xs text-muted-foreground">
                <div className="border-t pt-1 px-4">Class Teacher</div>
                <div className="border-t pt-1 px-4">
                  {school?.principalName || "Headteacher / Principal"}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 print:hidden">
                <Button size="sm" onClick={() => window.print()}>
                  <Printer className="mr-1 size-4" />
                  Print Marksheet
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

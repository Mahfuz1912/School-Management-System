"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import {
  ArrowLeft,
  Search,
  GraduationCap,
  TrendingUp,
  TrendingDown,
  Building2,
} from "lucide-react";

interface ClassOption {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

interface SubjectMark {
  subjectName: string;
  marksObtained: number;
  totalMarks: number;
  percentage: number;
  grade?: string;
  gpaPoints?: number | null;
}

interface ExamData {
  examId: string;
  examName: string;
  examDate: string;
  examType: string;
  subjects: SubjectMark[];
  totalObtained: number;
  totalPossible: number;
  overallPercentage: number;
  overallGrade?: string;
  overallGpa?: number | null;
  gradeSystemType?: string;
}

interface StudentResults {
  student: {
    studentIdNumber: string;
    fullName: string;
    className: string;
    sectionName: string;
  };
  exams: ExamData[];
  attendance: { present: number; absent: number; late: number; total: number };
}

function getGradeColor(grade: string | undefined, pct: number): string {
  if (grade === "F") return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
  if (pct >= 80) return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200";
  if (pct >= 60) return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
  if (pct >= 33) return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200";
  return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
}

interface SchoolOption {
  id: string;
  slug: string;
  name: string;
  eiin: string;
}

export default function ResultLookupPage() {
  return (
    <Suspense>
      <ResultLookupContent />
    </Suspense>
  );
}

function ResultLookupContent() {
  const searchParams = useSearchParams();
  const initialSlug = (searchParams.get("school") ?? "").trim().toLowerCase();
  const isLockedToSchool = Boolean(initialSlug);

  const [schools, setSchools] = useState<SchoolOption[]>([]);
  const [lockedSchool, setLockedSchool] = useState<SchoolOption | null>(null);
  const [selectedSlug, setSelectedSlug] = useState("");
  const effectiveSlug = isLockedToSchool ? initialSlug : selectedSlug;
  const [showResults, setShowResults] = useState(false);
  const [phone, setPhone] = useState("");
  const [studentId, setStudentId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [classOptions, setClassOptions] = useState<ClassOption[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<StudentResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const selectedClass = classOptions.find((c) => c.id === selectedClassId);
  const sections = selectedClass?.sections ?? [];

  useEffect(() => {
    if (isLockedToSchool) {
      fetch(`/api/public/school?slug=${encodeURIComponent(initialSlug)}`)
        .then((r) => r.json())
        .then((data) => {
          if (data && data.slug) {
            setLockedSchool({
              id: data.id,
              slug: data.slug,
              name: data.name,
              eiin: data.eiin,
            });
            setError("");
          } else {
            setLockedSchool(null);
            setError("School not found.");
          }
        })
        .catch(() => {});
      return;
    }

    fetch("/api/public/school")
      .then((r) => r.json())
      .then((data) => {
        const list: SchoolOption[] = data?.schools ?? [];
        setSchools(list);
        if (list.length === 1) {
          setSelectedSlug(list[0].slug);
        }
      })
      .catch(() => {});
  }, [initialSlug, isLockedToSchool]);

  useEffect(() => {
    if (!effectiveSlug) return;
    fetch(`/api/public/classes?slug=${encodeURIComponent(effectiveSlug)}`)
      .then((r) => r.json())
      .then((data) => setClassOptions(data.classes ?? []))
      .catch(() => {});
  }, [effectiveSlug]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveSlug || !phone.trim() || !studentId.trim() || !selectedClassId || !selectedSectionId) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/result-lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolSlug: effectiveSlug,
          phone: phone.trim(),
          studentId: studentId.trim(),
          classId: selectedClassId,
          sectionId: selectedSectionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No student found matching these details");
        return;
      }
      setSelectedStudent(data);
      setShowResults(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-950">
      <div className="mx-auto max-w-2xl px-4 py-8">
        {isLockedToSchool && (
          <div className="mb-4">
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/${encodeURIComponent(initialSlug)}`}>
                <ArrowLeft className="mr-1.5 size-4" />
                Back to School Portal
              </Link>
            </Button>
          </div>
        )}

        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold">
            {isLockedToSchool && lockedSchool
              ? `${lockedSchool.name} — Result Portal`
              : "School Result Portal"}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {isLockedToSchool && lockedSchool
              ? `EIIN: ${lockedSchool.eiin} · View student results and attendance`
              : "View student results and attendance"}
          </p>
        </div>

        {error && (
          <div className="bg-destructive/10 border-destructive/20 mb-4 rounded-lg border px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* Input Form */}
        {!showResults && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Search className="size-4" />
                Student Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSearch} className="space-y-4">
                <div>
                  <Label className="text-xs">School</Label>
                  {isLockedToSchool ? (
                    <div className="bg-muted/50 border-border mt-1 flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium">
                      <Building2 className="text-primary size-4 shrink-0" />
                      <span>
                        {lockedSchool
                          ? `${lockedSchool.name} (EIIN: ${lockedSchool.eiin})`
                          : initialSlug}
                      </span>
                    </div>
                  ) : (
                    <Select
                      value={effectiveSlug}
                      onValueChange={(v) => {
                        setSelectedSlug(v);
                        setSelectedClassId("");
                        setSelectedSectionId("");
                      }}
                    >
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder="Select school" />
                      </SelectTrigger>
                      <SelectContent>
                        {schools.map((sc) => (
                          <SelectItem key={sc.id} value={sc.slug}>
                            {sc.name} (EIIN: {sc.eiin})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                <div>
                  <Label htmlFor="phone" className="text-xs">
                    Guardian Phone Number
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="01XXXXXXXXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    minLength={11}
                    className="mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="studentId" className="text-xs">
                    Student ID
                  </Label>
                  <Input
                    id="studentId"
                    type="text"
                    placeholder="STU-XXXX-XXXX"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    required
                    className="mt-1"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Class</Label>
                    <Select
                      value={selectedClassId}
                      onValueChange={(v) => {
                        setSelectedClassId(v);
                        setSelectedSectionId("");
                      }}
                    >
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder="Select class" />
                      </SelectTrigger>
                      <SelectContent>
                        {classOptions.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="text-xs">Section</Label>
                    <Select
                      value={selectedSectionId}
                      onValueChange={setSelectedSectionId}
                      disabled={!selectedClassId}
                    >
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder="Select section" />
                      </SelectTrigger>
                      <SelectContent>
                        {sections.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={
                    loading ||
                    !phone.trim() ||
                    !studentId.trim() ||
                    !selectedClassId ||
                    !selectedSectionId
                  }
                >
                  {loading ? "Searching..." : "Search"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Results */}
        {showResults && selectedStudent && (
          <div className="space-y-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowResults(false);
                setSelectedStudent(null);
                setError("");
              }}
            >
              <ArrowLeft className="mr-1 size-3" />
              Back to Search
            </Button>

            {/* Student Info */}
            <Card>
              <CardContent className="pt-4">
                <div className="flex items-center gap-4">
                  <div className="bg-primary/10 flex size-10 items-center justify-center rounded-full">
                    <GraduationCap className="text-primary size-5" />
                  </div>
                  <div>
                    <p className="font-semibold">
                      {selectedStudent.student.fullName}
                    </p>
                    <p className="text-muted-foreground text-sm">
                      {selectedStudent.student.studentIdNumber} ·{" "}
                      {selectedStudent.student.className} -{" "}
                      {selectedStudent.student.sectionName}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Attendance Summary */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">
                  Attendance (This Month)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-lg font-bold text-emerald-600">
                      {selectedStudent.attendance.present}
                    </p>
                    <p className="text-muted-foreground text-xs">Present</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-red-600">
                      {selectedStudent.attendance.absent}
                    </p>
                    <p className="text-muted-foreground text-xs">Absent</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-yellow-600">
                      {selectedStudent.attendance.late}
                    </p>
                    <p className="text-muted-foreground text-xs">Late</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Exam Results */}
            {selectedStudent.exams.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                  No exam results available yet.
                </CardContent>
              </Card>
            ) : (
              selectedStudent.exams.map((exam) => (
                <Card key={exam.examId}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-sm">
                          {exam.examName}
                        </CardTitle>
                        {exam.examType && (
                          <Badge variant="outline" className="text-xs">
                            {exam.examType}
                          </Badge>
                        )}
                      </div>
                      <Badge
                        className={getGradeColor(
                          exam.overallGrade,
                          exam.overallPercentage,
                        )}
                      >
                        {exam.overallGrade ?? "—"}
                        {exam.overallGpa !== null && exam.overallGpa !== undefined
                          ? ` (${exam.gradeSystemType ?? "GPA"}: ${exam.overallGpa.toFixed(2)})`
                          : ""}{" "}
                        — {exam.overallPercentage}%
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Subject</TableHead>
                          <TableHead className="text-right">Marks</TableHead>
                          <TableHead className="text-right">%</TableHead>
                          <TableHead className="text-right">Grade</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {exam.subjects.map((sub) => (
                          <TableRow key={sub.subjectName}>
                            <TableCell className="font-medium text-sm">
                              {sub.subjectName}
                            </TableCell>
                            <TableCell className="text-right font-mono text-sm">
                              {sub.marksObtained} / {sub.totalMarks}
                            </TableCell>
                            <TableCell className="text-right text-sm">
                              <span className="inline-flex items-center gap-1">
                                {sub.percentage >= 50 ? (
                                  <TrendingUp className="text-emerald-500 size-3" />
                                ) : (
                                  <TrendingDown className="text-red-500 size-3" />
                                )}
                                {sub.percentage}%
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <Badge
                                variant="secondary"
                                className={`text-xs ${getGradeColor(sub.grade, sub.percentage)}`}
                              >
                                {sub.grade ?? "—"}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="font-semibold">
                          <TableCell className="text-sm">Total</TableCell>
                          <TableCell className="text-right font-mono text-sm">
                            {exam.totalObtained} / {exam.totalPossible}
                          </TableCell>
                          <TableCell className="text-right text-sm">
                            {exam.overallPercentage}%
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge
                              className={getGradeColor(
                                exam.overallGrade,
                                exam.overallPercentage,
                              )}
                            >
                              {exam.overallGrade ?? "—"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

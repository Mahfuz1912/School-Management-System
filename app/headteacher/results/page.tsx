"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Search, ChevronLeft, ChevronRight, ExternalLink, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import Link from "next/link";

interface FilterClass {
  id: string;
  name: string;
}

interface FilterSection {
  id: string;
  name: string;
  class: { id: string; name: string };
}

interface FilterExam {
  id: string;
  name: string;
  date: string;
  classId?: string;
  className: string;
}

interface SubjectResult {
  subjectName: string;
  marks: { examName: string; obtained: number; total: number }[];
}

interface StudentResult {
  id: string;
  studentIdNumber: string;
  fullName: string;
  subjects: SubjectResult[];
  totalObtained: number;
  totalPossible: number;
  percentage: number;
  grade?: string;
}

interface ResultsResponse {
  classes: FilterClass[];
  sections: FilterSection[];
  exams: FilterExam[];
  students: StudentResult[];
  total: number;
  page: number;
  totalPages: number;
}

export default function ResultsPage() {
  const [classes, setClasses] = useState<FilterClass[]>([]);
  const [sections, setSections] = useState<FilterSection[]>([]);
  const [exams, setExams] = useState<FilterExam[]>([]);

  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [examId, setExamId] = useState("");

  const [students, setStudents] = useState<StudentResult[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const res = await fetch("/api/headteacher/results?limit=1");
      if (!cancelled && res.ok) {
        const data: ResultsResponse = await res.json();
        setClasses(data.classes);
        setSections(data.sections);
        setExams(data.exams);
      }
      if (!cancelled) setLoading(false);
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchResults = useCallback(
    async (targetPage: number) => {
      if (!classId || !sectionId) return;
      setSearching(true);
      try {
        const params = new URLSearchParams({
          classId,
          sectionId,
          page: targetPage.toString(),
          limit: "20",
        });
        if (examId) params.set("examId", examId);
        const res = await fetch(`/api/headteacher/results?${params}`);
        if (!res.ok) throw new Error();
        const data: ResultsResponse = await res.json();
        setStudents(data.students);
        setTotalPages(data.totalPages);
        setPage(data.page);
      } catch {
        toast.error("Failed to load results");
      } finally {
        setSearching(false);
      }
    },
    [classId, sectionId, examId],
  );

  const filteredSections = sections.filter(
    (s) => !classId || s.class.id === classId,
  );
  const filteredExams = exams.filter(
    (e) => !classId || !e.classId || e.classId === classId,
  );

  const handleExportCsv = () => {
    if (students.length === 0) return;
    const headers = [
      "Student ID",
      "Name",
      "Obtained",
      "Total",
      "Percentage",
      "Grade",
    ];
    const rows = students.map((s) => [
      s.studentIdNumber,
      `"${s.fullName.replace(/"/g, '""')}"`,
      s.totalObtained,
      s.totalPossible,
      `${s.percentage}%`,
      s.grade ?? "",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "headteacher-results.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  function getPercentageBadge(percentage: number) {
    if (percentage >= 60) {
      return (
        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
          {percentage.toFixed(1)}%
        </Badge>
      );
    }
    if (percentage >= 40) {
      return (
        <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">
          {percentage.toFixed(1)}%
        </Badge>
      );
    }
    return (
      <Badge className="bg-red-100 text-red-800 hover:bg-red-100">
        {percentage.toFixed(1)}%
      </Badge>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground text-sm">Loading...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Results Overview</h1>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          value={classId}
          onChange={(e) => {
            setClassId(e.target.value);
            setSectionId("");
            setExamId("");
            setStudents([]);
            setTotalPages(0);
          }}
          className="border-input bg-background rounded-md border px-3 py-2 text-sm"
        >
          <option value="">Select Class</option>
          {classes.map((cls) => (
            <option key={cls.id} value={cls.id}>
              {cls.name}
            </option>
          ))}
        </select>
        <select
          value={sectionId}
          onChange={(e) => {
            setSectionId(e.target.value);
            setStudents([]);
            setTotalPages(0);
          }}
          disabled={!classId}
          className="border-input bg-background rounded-md border px-3 py-2 text-sm"
        >
          <option value="">Select Section</option>
          {filteredSections.map((sec) => (
            <option key={sec.id} value={sec.id}>
              {sec.name}
            </option>
          ))}
        </select>
        <select
          value={examId}
          onChange={(e) => {
            setExamId(e.target.value);
            setStudents([]);
            setTotalPages(0);
          }}
          className="border-input bg-background rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All Exams</option>
          {filteredExams.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.name} ({ex.className})
            </option>
          ))}
        </select>
        <Button
          size="sm"
          onClick={() => fetchResults(1)}
          disabled={!classId || !sectionId || searching}
        >
          <Search className="mr-1 size-4" />
          {searching ? "Searching..." : "Search"}
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Results</CardTitle>
          {students.length > 0 && (
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              <Download className="mr-1 size-4" />
              Export CSV
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {!classId || !sectionId ? (
            <p className="text-muted-foreground py-10 text-center text-sm">
              Select a class and section, then click Search to view results.
            </p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Subjects</TableHead>
                    <TableHead>Obtained / Total</TableHead>
                    <TableHead>Percentage</TableHead>
                    <TableHead className="w-20">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="text-muted-foreground text-center"
                      >
                        No results found
                      </TableCell>
                    </TableRow>
                  ) : (
                    students.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell>
                          <Badge variant="outline">
                            {student.studentIdNumber}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium">
                          {student.fullName}
                        </TableCell>
                        <TableCell className="text-sm">
                          {student.subjects
                            .map((s) => s.subjectName)
                            .join(", ")}
                        </TableCell>
                        <TableCell>
                          {student.totalObtained} / {student.totalPossible}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            {getPercentageBadge(student.percentage)}
                            {student.grade && (
                              <Badge variant="outline">{student.grade}</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Link href={`/headteacher/results/${student.id}`}>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8"
                            >
                              <ExternalLink className="size-4" />
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => fetchResults(page - 1)}
                  >
                    <ChevronLeft className="mr-1 size-4" />
                    Previous
                  </Button>
                  <span className="text-muted-foreground text-sm">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => fetchResults(page + 1)}
                  >
                    Next
                    <ChevronRight className="ml-1 size-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BarChart3, TrendingUp, TrendingDown, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

interface StudentInfo {
  fullName: string;
  studentIdNumber: string;
  className: string;
  sectionName: string;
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
  subjects: SubjectMark[];
  totalObtained: number;
  totalPossible: number;
  overallPercentage: number;
  overallGrade?: string;
  overallGpa?: number | null;
  passed?: boolean;
  gradeSystemType?: string;
}

interface ResultsData {
  student: StudentInfo;
  exams: ExamData[];
}

function getGradeColor(grade: string | undefined, pct: number): string {
  if (grade === "F") return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
  if (pct >= 80) return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200";
  if (pct >= 60) return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
  if (pct >= 33) return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200";
  return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
}

export default function StudentResultsPage() {
  const [data, setData] = useState<ResultsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/student/results")
      .then((res) => res.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setData(d);
        setLoading(false);
      })
      .catch(() => {
        setError("Failed to load results");
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
        Loading results...
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-destructive text-center py-20 text-sm">{error}</div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BarChart3 className="size-5" />
          <h1 className="text-2xl font-bold">My Results</h1>
        </div>
        {data.exams.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="print:hidden"
            onClick={() => window.print()}
          >
            <Printer className="mr-1 size-4" />
            Print Report Card
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-4">
            <p className="text-muted-foreground text-xs">Name</p>
            <p className="font-medium">{data.student.fullName}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-muted-foreground text-xs">Student ID</p>
            <p className="font-mono text-sm font-medium">
              {data.student.studentIdNumber}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-muted-foreground text-xs">Class & Section</p>
            <p className="font-medium">
              {data.student.className} - {data.student.sectionName}
            </p>
          </CardContent>
        </Card>
      </div>

      {data.exams.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No exam results available yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {data.exams.map((exam) => (
            <Card key={exam.examId}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{exam.examName}</CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono text-xs">
                      {new Date(exam.examDate).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </Badge>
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
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Subject</TableHead>
                      <TableHead className="text-right">Marks</TableHead>
                      <TableHead className="text-right">Percentage</TableHead>
                      <TableHead className="text-right">Grade</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {exam.subjects.map((sub) => (
                      <TableRow key={sub.subjectName}>
                        <TableCell className="font-medium">
                          {sub.subjectName}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {sub.marksObtained} / {sub.totalMarks}
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="inline-flex items-center gap-1 text-sm">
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
                            className={getGradeColor(sub.grade, sub.percentage)}
                          >
                            {sub.grade ?? "—"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="font-semibold">
                      <TableCell>Total</TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        {exam.totalObtained} / {exam.totalPossible}
                      </TableCell>
                      <TableCell className="text-right">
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
          ))}
        </div>
      )}
    </div>
  );
}

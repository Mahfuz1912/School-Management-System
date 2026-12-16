"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Printer, BarChart3, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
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

interface StudentPerformance {
  school: {
    name: string;
    eiin: string;
    address: string;
  } | null;
  student: {
    id: string;
    studentIdNumber: string;
    fullName: string;
    class: string;
    section: string;
    admissionYear: number;
  };
  exams: {
    examId: string;
    examName: string;
    examDate: string;
    subjects: {
      subjectId: string;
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
  subjectAverages: {
    name: string;
    average: number;
    examsCount: number;
  }[];
}

export default function HeadteacherStudentResultDetailPage() {
  const params = useParams<{ studentId: string }>();
  const [data, setData] = useState<StudentPerformance | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!params?.studentId) return;
    fetch(`/api/headteacher/results/${params.studentId}`)
      .then((res) => res.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setData(d);
      })
      .catch(() => setError("Failed to load student performance"))
      .finally(() => setLoading(false));
  }, [params?.studentId]);

  if (loading) {
    return (
      <div className="text-muted-foreground flex items-center justify-center py-20 text-sm">
        Loading student performance...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-destructive text-sm">
          {error || "Student not found"}
        </p>
        <Button variant="outline" size="sm" asChild>
          <Link href="/headteacher/results">
            <ArrowLeft className="mr-1 size-4" />
            Back to Results
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/headteacher/results">
            <ArrowLeft className="mr-1 size-4" />
            Back to Results
          </Link>
        </Button>
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="mr-1 size-4" />
          Print Report
        </Button>
      </div>

      {/* Student Header */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-6">
          <div className="flex items-center gap-4">
            <div className="bg-primary/10 flex size-12 items-center justify-center rounded-xl">
              <GraduationCap className="text-primary size-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold">{data.student.fullName}</h1>
              <p className="text-muted-foreground text-sm">
                {data.student.studentIdNumber} · {data.student.class} (
                {data.student.section}) · Admission{" "}
                {data.student.admissionYear}
              </p>
            </div>
          </div>
          {data.school && (
            <div className="text-right text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">
                {data.school.name}
              </p>
              <p>EIIN: {data.school.eiin}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Subject Averages */}
      {data.subjectAverages.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="size-4" />
              Subject-wise Averages Across Exams
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.subjectAverages.map((sub) => (
              <div
                key={sub.name}
                className="flex items-center justify-between rounded-lg border p-3"
              >
                <div>
                  <p className="text-sm font-medium">{sub.name}</p>
                  <p className="text-muted-foreground text-xs">
                    {sub.examsCount} exam(s)
                  </p>
                </div>
                <Badge
                  variant={sub.average >= 60 ? "default" : "secondary"}
                  className={
                    sub.average >= 80
                      ? "bg-emerald-600"
                      : sub.average < 33
                        ? "bg-red-600 text-white"
                        : ""
                  }
                >
                  {sub.average.toFixed(1)}%
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Exam Breakdowns */}
      {data.exams.length === 0 ? (
        <Card>
          <CardContent className="text-muted-foreground py-12 text-center text-sm">
            No exam marks recorded for this student yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {data.exams.map((exam) => (
            <Card key={exam.examId}>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle className="text-base">{exam.examName}</CardTitle>
                  <p className="text-muted-foreground text-xs">
                    {new Date(exam.examDate).toLocaleDateString()}
                  </p>
                </div>
                <Badge>
                  {exam.overallGrade}
                  {exam.overallGpa !== null
                    ? ` (${exam.gradeSystemType}: ${exam.overallGpa.toFixed(2)})`
                    : ""}{" "}
                  — {exam.overallPercentage}%
                </Badge>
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
                      <TableRow key={sub.subjectId}>
                        <TableCell className="font-medium">
                          {sub.subjectName}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {sub.marksObtained} / {sub.totalMarks}
                        </TableCell>
                        <TableCell className="text-right text-sm">
                          {sub.percentage}%
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant={
                              sub.grade === "F" ? "destructive" : "secondary"
                            }
                          >
                            {sub.grade}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="font-semibold">
                      <TableCell>Total</TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        {exam.totalObtained} / {exam.totalPossible}
                      </TableCell>
                      <TableCell className="text-right text-sm">
                        {exam.overallPercentage}%
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge>{exam.overallGrade}</Badge>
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

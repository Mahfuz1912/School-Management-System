"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { UserCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface ClassOption {
  id: string;
  name: string;
}

interface SectionOption {
  id: string;
  name: string;
  classId: string;
}

interface StudyYear {
  name: string;
}

interface StudentItem {
  id: string;
  studentIdNumber: string;
  fullName: string;
  classId: string;
  sectionId: string;
  classRoll?: number | null;
  class: ClassOption;
  section: { id: string; name: string; classId: string };
  studyYear?: StudyYear | null;
  guardianPhoneNumber?: string;
}

interface PaginatedResponse {
  data: StudentItem[];
  total: number;
  page: number;
  totalPages: number;
}

interface CurrentStudyYear {
  name: string;
  startDate: string;
  endDate: string;
}

export default function RenewStudentsPage() {
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [search, setSearch] = useState("");
  const [filterClassId, setFilterClassId] = useState("");
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [currentYear, setCurrentYear] = useState<CurrentStudyYear | null>(null);

  const [renewDialogOpen, setRenewDialogOpen] = useState(false);
  const [lookupStudentId, setLookupStudentId] = useState("");
  const [foundStudent, setFoundStudent] = useState<StudentItem | null>(null);
  const [renewClassId, setRenewClassId] = useState("");
  const [renewSectionId, setRenewSectionId] = useState("");
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkFromClassId, setBulkFromClassId] = useState("");
  const [bulkToClassId, setBulkToClassId] = useState("");
  const [bulkToSectionId, setBulkToSectionId] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const [classesRes, sectionsRes, yearRes] = await Promise.all([
        fetch("/api/admin/classes?limit=100"),
        fetch("/api/admin/sections?limit=100"),
        fetch("/api/admin/study-year"),
      ]);
      if (!cancelled) {
        const classesData = await classesRes.json();
        const sectionsData = await sectionsRes.json();
        setClasses(classesData.data as ClassOption[]);
        setSections(sectionsData.data as SectionOption[]);
        if (yearRes.ok) {
          const years = await yearRes.json();
          const current = years.find(
            (y: { isCurrent: boolean }) => y.isCurrent,
          );
          if (current) {
            setCurrentYear({
              name: current.name,
              startDate: current.startDate,
              endDate: current.endDate,
            });
          }
        }
      }
      if (!cancelled) setLoading(false);
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const params = new URLSearchParams({
          page: page.toString(),
          limit: "20",
        });
        if (search) params.set("search", search);
        if (filterClassId) params.set("classId", filterClassId);
        const res = await fetch(`/api/admin/students/renew?${params}`);
        if (!res.ok || cancelled) return;
        const data: PaginatedResponse = await res.json();
        setStudents(data.data);
        setTotalPages(data.totalPages);
      } catch {
        if (!cancelled) toast.error("Failed to load students");
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [page, search, filterClassId, refreshKey]);

  const renewSections = sections.filter(
    (s) => !renewClassId || s.classId === renewClassId,
  );
  const bulkToSections = sections.filter(
    (s) => !bulkToClassId || s.classId === bulkToClassId,
  );

  const handleLookup = async () => {
    if (!lookupStudentId.trim()) {
      toast.error("Enter a student ID");
      return;
    }
    try {
      const params = new URLSearchParams({
        search: lookupStudentId.trim(),
        limit: "50",
      });
      const res = await fetch(`/api/admin/students/old?${params}`);
      if (!res.ok) throw new Error();
      const data: PaginatedResponse = await res.json();
      const found = data.data.find(
        (s) =>
          s.studentIdNumber.toLowerCase() ===
          lookupStudentId.trim().toLowerCase(),
      );
      if (!found) {
        toast.error("Student not found in old students list");
        return;
      }
      setFoundStudent(found);
      setLookupStudentId("");
      setRenewClassId("");
      setRenewSectionId("");
    } catch {
      toast.error("Failed to look up student");
    }
  };

  const handleRenew = async () => {
    if (!foundStudent) return;
    if (!renewClassId || !renewSectionId) {
      toast.error("Please select a class and section");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/students/renew", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: foundStudent.id,
          newClassId: renewClassId,
          newSectionId: renewSectionId,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success(
        `${foundStudent.fullName} renewed to ${classes.find((c) => c.id === renewClassId)?.name ?? "new class"}`,
      );
      setRenewDialogOpen(false);
      setFoundStudent(null);
      setRenewClassId("");
      setRenewSectionId("");
      setRefreshKey((k) => k + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to renew student");
    } finally {
      setSaving(false);
    }
  };

  const handleBulkPromote = async () => {
    if (!bulkFromClassId || !bulkToClassId || !bulkToSectionId) {
      toast.error("Select source class, target class, and target section");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/students/renew", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromClassId: bulkFromClassId,
          newClassId: bulkToClassId,
          newSectionId: bulkToSectionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Bulk promotion failed");
      toast.success(`Renewed / promoted ${data.renewedCount} student(s)`);
      setBulkOpen(false);
      setBulkFromClassId("");
      setBulkToClassId("");
      setBulkToSectionId("");
      setRefreshKey((k) => k + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to promote class");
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Renew Students</h1>
        {currentYear && (
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-sm">
              Current Study Year:
            </span>
            <Badge className="bg-green-100 text-green-800">
              {currentYear.name}
            </Badge>
            <span className="text-muted-foreground text-xs">
              ({new Date(currentYear.startDate).toLocaleDateString()} –{" "}
              {new Date(currentYear.endDate).toLocaleDateString()})
            </span>
          </div>
        )}
      </div>

      {!currentYear && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          No active study year. Go to{" "}
          <Link href="/admin/study-year" className="font-medium underline">
            Study Year Setup
          </Link>{" "}
          to activate one first.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search by name or ID..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="max-w-sm"
        />
        <select
          value={filterClassId}
          onChange={(e) => {
            setFilterClassId(e.target.value);
            setPage(1);
          }}
          className="border-input bg-background rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All Classes</option>
          {classes.map((cls) => (
            <option key={cls.id} value={cls.id}>
              {cls.name}
            </option>
          ))}
        </select>
        <Button
          onClick={() => {
            setLookupStudentId("");
            setFoundStudent(null);
            setRenewClassId("");
            setRenewSectionId("");
            setRenewDialogOpen(true);
          }}
        >
          <UserCheck className="mr-1 size-4" />
          Renew Student
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            setBulkFromClassId("");
            setBulkToClassId("");
            setBulkToSectionId("");
            setBulkOpen(true);
          }}
        >
          Bulk Promote Class
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Students</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Section</TableHead>
                <TableHead>Roll</TableHead>
                <TableHead>Study Year</TableHead>
                <TableHead>Guardian Phone</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-muted-foreground text-center"
                  >
                    No active students found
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
                    <TableCell>{student.class.name}</TableCell>
                    <TableCell>{student.section.name}</TableCell>
                    <TableCell>{student.classRoll ?? "-"}</TableCell>
                    <TableCell>
                      {student.studyYear ? (
                        <Badge variant="secondary">
                          {student.studyYear.name}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">
                          —
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {student.guardianPhoneNumber ?? "—"}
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
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="text-muted-foreground text-sm">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Renew Modal */}
      <Dialog open={renewDialogOpen} onOpenChange={setRenewDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renew Student</DialogTitle>
          </DialogHeader>
          {!foundStudent ? (
            <div className="space-y-4">
              <p className="text-muted-foreground text-sm">
                Enter Student ID to look up from old students:
              </p>
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. STU-2026-0001"
                  value={lookupStudentId}
                  onChange={(e) => setLookupStudentId(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleLookup();
                  }}
                />
                <Button onClick={handleLookup}>Lookup</Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-md border p-3">
                <p className="text-sm">
                  <span className="text-muted-foreground">Student: </span>
                  <span className="font-medium">
                    {foundStudent.fullName}
                  </span>
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">ID: </span>
                  <span className="font-medium">
                    {foundStudent.studentIdNumber}
                  </span>
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">Old Class: </span>
                  <span className="font-medium">
                    {foundStudent.class.name} - {foundStudent.section.name}
                  </span>
                </p>
                {foundStudent.studyYear && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">Study Year: </span>
                    <span className="font-medium">
                      {foundStudent.studyYear.name}
                    </span>
                  </p>
                )}
              </div>
              <p className="text-sm font-medium">Select Next Class</p>
              <select
                value={renewClassId}
                onChange={(e) => {
                  setRenewClassId(e.target.value);
                  setRenewSectionId("");
                }}
                className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="">Select Class</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
              <select
                value={renewSectionId}
                onChange={(e) => setRenewSectionId(e.target.value)}
                className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
                disabled={!renewClassId}
              >
                <option value="">Select Section</option>
                {renewSections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRenewDialogOpen(false);
                setFoundStudent(null);
              }}
            >
              Cancel
            </Button>
            {foundStudent && (
              <Button onClick={handleRenew} disabled={saving}>
                {saving ? "Renewing..." : "Confirm Renew"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Promote Class Modal */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bulk Promote Unrenewed Class</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-muted-foreground text-xs">
              Promotes all unrenewed students from the selected source class into
              the target class and section for the current study year.
            </p>
            <select
              value={bulkFromClassId}
              onChange={(e) => setBulkFromClassId(e.target.value)}
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">From Class (Unrenewed)</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
            <select
              value={bulkToClassId}
              onChange={(e) => {
                setBulkToClassId(e.target.value);
                setBulkToSectionId("");
              }}
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">To Next Class</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
            <select
              value={bulkToSectionId}
              onChange={(e) => setBulkToSectionId(e.target.value)}
              disabled={!bulkToClassId}
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm disabled:opacity-50"
            >
              <option value="">To Section</option>
              {bulkToSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name}
                </option>
              ))}
            </select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleBulkPromote} disabled={saving}>
              {saving ? "Promoting..." : "Confirm Bulk Promote"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

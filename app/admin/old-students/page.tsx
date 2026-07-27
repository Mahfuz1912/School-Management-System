"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Trash2, AlertTriangle, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  fatherName?: string | null;
  motherName?: string | null;
  guardianPhoneNumber?: string;
}

interface PaginatedResponse {
  data: StudentItem[];
  total: number;
  page: number;
  totalPages: number;
}

export default function OldStudentsPage() {
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [search, setSearch] = useState("");
  const [filterClassId, setFilterClassId] = useState("");
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [allSections, setAllSections] = useState<SectionOption[]>([]);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StudentItem | null>(null);
  const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [renewDialogOpen, setRenewDialogOpen] = useState(false);
  const [renewTarget, setRenewTarget] = useState<StudentItem | null>(null);
  const [renewClassId, setRenewClassId] = useState("");
  const [renewSectionId, setRenewSectionId] = useState("");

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
        const res = await fetch(`/api/admin/students/old?${params}`);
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

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const [classesRes, sectionsRes] = await Promise.all([
        fetch("/api/admin/classes?limit=100"),
        fetch("/api/admin/sections?limit=100"),
      ]);
      if (!cancelled) {
        const classesData = await classesRes.json();
        const sectionsData = await sectionsRes.json();
        setClasses(classesData.data as ClassOption[]);
        setAllSections(sectionsData.data as SectionOption[]);
      }
      if (!cancelled) setLoading(false);
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const renewSections = allSections.filter(
    (s) => !renewClassId || s.classId === renewClassId,
  );

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/admin/students/old/${deleteTarget.id}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error();
      toast.success(`${deleteTarget.fullName} permanently deleted`);
      setDeleteDialogOpen(false);
      setDeleteTarget(null);
      setRefreshKey((k) => k + 1);
    } catch {
      toast.error("Failed to delete student");
    } finally {
      setSaving(false);
    }
  };

  const handleBulkDelete = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/students/old", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      toast.success(`${data.deleted} student(s) permanently deleted`);
      setBulkDeleteDialogOpen(false);
      setRefreshKey((k) => k + 1);
    } catch {
      toast.error("Failed to delete students");
    } finally {
      setSaving(false);
    }
  };

  const openRenewDialog = (student: StudentItem) => {
    setRenewTarget(student);
    setRenewClassId("");
    setRenewSectionId("");
    setRenewDialogOpen(true);
  };

  const handleRenew = async () => {
    if (!renewTarget) return;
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
          studentId: renewTarget.id,
          newClassId: renewClassId,
          newSectionId: renewSectionId,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success(
        `${renewTarget.fullName} renewed to ${classes.find((c) => c.id === renewClassId)?.name ?? "new class"}`,
      );
      setRenewDialogOpen(false);
      setRenewTarget(null);
      setRenewClassId("");
      setRenewSectionId("");
      setRefreshKey((k) => k + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to renew student");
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
        <h1 className="text-2xl font-bold">Old Students</h1>
        <Button
          variant="destructive"
          onClick={() => setBulkDeleteDialogOpen(true)}
          disabled={students.length === 0}
        >
          <Trash2 className="mr-1 size-4" />
          Delete All
        </Button>
      </div>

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
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Not Renewed Students</CardTitle>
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
                <TableHead className="w-28">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="text-muted-foreground text-center"
                  >
                    No old students found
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
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {student.guardianPhoneNumber}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="default"
                          size="sm"
                          onClick={() => openRenewDialog(student)}
                        >
                          <UserCheck className="mr-1 size-3" />
                          Renew
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            setDeleteTarget(student);
                            setDeleteDialogOpen(true);
                          }}
                        >
                          <Trash2 className="size-3" />
                        </Button>
                      </div>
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

      {/* Renew Dialog */}
      <Dialog open={renewDialogOpen} onOpenChange={setRenewDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renew Student</DialogTitle>
          </DialogHeader>
          {renewTarget && (
            <div className="space-y-4">
              <div className="rounded-md border p-3">
                <p className="text-sm">
                  <span className="text-muted-foreground">Student: </span>
                  <span className="font-medium">
                    {renewTarget.fullName}
                  </span>
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">ID: </span>
                  <span className="font-medium">
                    {renewTarget.studentIdNumber}
                  </span>
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">Old Class: </span>
                  <span className="font-medium">
                    {renewTarget.class.name} - {renewTarget.section.name}
                  </span>
                </p>
                {renewTarget.studyYear && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">Study Year: </span>
                    <span className="font-medium">
                      {renewTarget.studyYear.name}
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
                setRenewTarget(null);
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleRenew} disabled={saving}>
              {saving ? "Renewing..." : "Confirm Renew"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Single Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Permanently Delete Student</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-start gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3">
              <AlertTriangle className="text-destructive mt-0.5 size-4 shrink-0" />
              <p className="text-sm">
                This action is <strong>irreversible</strong>. All data for
                &ldquo;{deleteTarget?.fullName}&rdquo; will be permanently
                removed from the database.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={saving}
            >
              {saving ? "Deleting..." : "Permanently Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Dialog */}
      <Dialog open={bulkDeleteDialogOpen} onOpenChange={setBulkDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete All Old Students</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-start gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3">
              <AlertTriangle className="text-destructive mt-0.5 size-4 shrink-0" />
              <p className="text-sm">
                This action is <strong>irreversible</strong>. This will
                permanently delete <strong>all</strong> unrenewed students from
                the database. This cannot be undone.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setBulkDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleBulkDelete}
              disabled={saving}
            >
              {saving
                ? "Deleting..."
                : "Permanently Delete All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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

interface TeacherOption {
  id: string;
  googleEmail: string | null;
  role: string;
}

interface SubjectOption {
  id: string;
  name: string;
}

interface ClassOption {
  id: string;
  name: string;
}

interface SectionOption {
  id: string;
  name: string;
  classId: string;
}

interface AssignmentItem {
  id: string;
  teacherId: string;
  subjectId: string;
  classId: string;
  sectionId: string;
  teacher: TeacherOption;
  subject: SubjectOption;
  class: ClassOption;
  section: SectionOption;
}

interface PaginatedResponse {
  data: AssignmentItem[];
  total: number;
  page: number;
  totalPages: number;
}

export default function AssignmentsPage() {
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);

  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AssignmentItem | null>(null);
  const [assignTeacherId, setAssignTeacherId] = useState("");
  const [assignSubjectId, setAssignSubjectId] = useState("");
  const [assignClassId, setAssignClassId] = useState("");
  const [assignSectionId, setAssignSectionId] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchAssignments = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/assignments?page=${page}&limit=20`);
      if (!res.ok) throw new Error();
      const data: PaginatedResponse = await res.json();
      setAssignments(data.data);
      setTotalPages(data.totalPages);
    } catch {
      toast.error("Failed to load assignments");
    }
  }, [page]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const [teachersRes, classesRes, sectionsRes] =
        await Promise.all([
          fetch("/api/admin/teachers?limit=100"),
          fetch("/api/admin/classes?limit=100"),
          fetch("/api/admin/sections?limit=100"),
        ]);
      if (!cancelled) {
        const [teachersData, classesData, sectionsData] =
          await Promise.all([
            teachersRes.json(),
            classesRes.json(),
            sectionsRes.json(),
          ]);
        setTeachers(teachersData.data as TeacherOption[]);
        setClasses(classesData.data as ClassOption[]);
        setSections(sectionsData.data as SectionOption[]);
      }
      const assignmentsRes = await fetch(
        `/api/admin/assignments?page=${page}&limit=20`,
      );
      if (!cancelled && assignmentsRes.ok) {
        const data: PaginatedResponse = await assignmentsRes.json();
        setAssignments(data.data);
        setTotalPages(data.totalPages);
      }
      if (!cancelled) setLoading(false);
    }
    init();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch subjects when class is selected in the dialog
  useEffect(() => {
    if (!assignClassId) return;
    let cancelled = false;
    async function load() {
      const res = await fetch(
        `/api/admin/subjects?limit=100&classId=${assignClassId}`,
      );
      if (!res.ok || cancelled) return;
      const data = await res.json();
      if (!cancelled) setSubjects(data.data ?? []);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [assignClassId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const res = await fetch(`/api/admin/assignments?page=${page}&limit=20`);
      if (!res.ok || cancelled) return;
      const data: PaginatedResponse = await res.json();
      setAssignments(data.data);
      setTotalPages(data.totalPages);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [page]);

  const filteredSections = sections.filter(
    (s) => !assignClassId || s.classId === assignClassId,
  );

  const handleAdd = async () => {
    if (
      !assignTeacherId ||
      !assignSubjectId ||
      !assignClassId ||
      !assignSectionId
    ) {
      toast.error("All fields are required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacherId: assignTeacherId,
          subjectId: assignSubjectId,
          classId: assignClassId,
          sectionId: assignSectionId,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success("Assignment created");
      setAddDialogOpen(false);
      setAssignTeacherId("");
      setAssignSubjectId("");
      setAssignClassId("");
      setAssignSectionId("");
      fetchAssignments();
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Failed to create assignment",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/assignments/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      toast.success("Assignment removed");
      setDeleteDialogOpen(false);
      setDeleteTarget(null);
      fetchAssignments();
    } catch {
      toast.error("Failed to remove assignment");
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
        <h1 className="text-2xl font-bold">Teacher Assignments</h1>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Subject-Class Assignments</CardTitle>
          <Button
            size="sm"
            onClick={() => {
              setAssignTeacherId("");
              setAssignSubjectId("");
              setAssignClassId("");
              setAssignSectionId("");
              setAddDialogOpen(true);
            }}
          >
            <Plus className="mr-1 size-4" />
            New Assignment
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Teacher</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Section</TableHead>
                <TableHead className="w-20">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignments.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="text-muted-foreground text-center"
                  >
                    No assignments found
                  </TableCell>
                </TableRow>
              ) : (
                assignments.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">
                      {a.teacher.googleEmail ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{a.subject.name}</Badge>
                    </TableCell>
                    <TableCell>{a.class.name}</TableCell>
                    <TableCell>{a.section.name}</TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive size-8"
                        onClick={() => {
                          setDeleteTarget(a);
                          setDeleteDialogOpen(true);
                        }}
                      >
                        <Trash2 className="size-4" />
                      </Button>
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

      {/* Add Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Assignment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <select
              value={assignTeacherId}
              onChange={(e) => setAssignTeacherId(e.target.value)}
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Select Teacher</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.googleEmail ?? t.id} (
                  {t.role === "HEADTEACHER" ? "Headteacher" : "Teacher"})
                </option>
              ))}
            </select>
            <select
              value={assignSubjectId}
              onChange={(e) => setAssignSubjectId(e.target.value)}
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Select Subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={assignClassId}
              onChange={(e) => {
                setAssignClassId(e.target.value);
                setAssignSectionId("");
                setAssignSubjectId("");
                setSubjects([]);
              }}
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Select Class</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={assignSectionId}
              onChange={(e) => setAssignSectionId(e.target.value)}
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
              disabled={!assignClassId}
            >
              <option value="">Select Section</option>
              {filteredSections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAdd} disabled={saving}>
              {saving ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Assignment</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            Are you sure you want to remove this assignment?
          </p>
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
              {saving ? "Removing..." : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

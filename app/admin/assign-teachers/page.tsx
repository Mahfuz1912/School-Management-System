"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";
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
}

interface TeacherOption {
  id: string;
  fullName: string;
  googleEmail: string | null;
}

interface SubjectOption {
  id: string;
  name: string;
  className: string;
}

interface AssignmentItem {
  id: string;
  teacherId: string;
  subjectId: string;
  classId: string;
  sectionId: string;
  teacherName: string;
  teacherEmail: string | null;
  subjectName: string;
  className: string;
  sectionName: string;
}

interface RawAssignment {
  id: string;
  teacherId: string;
  subjectId: string;
  classId: string;
  sectionId: string;
  teacher: { id: string; fullName: string | null; googleEmail: string | null };
  subject: { id: string; name: string };
  class: { id: string; name: string };
  section: { id: string; name: string };
}

export default function AssignTeachersPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);

  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [search, setSearch] = useState("");
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AssignmentItem | null>(null);
  const [dialogClassId, setDialogClassId] = useState("");
  const [dialogSectionId, setDialogSectionId] = useState("");
  const [dialogSubjectId, setDialogSubjectId] = useState("");
  const [dialogTeacherId, setDialogTeacherId] = useState("");
  const [dialogSubjects, setDialogSubjects] = useState<SubjectOption[]>([]);
  const [dialogSections, setDialogSections] = useState<SectionOption[]>([]);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AssignmentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [clsRes, teacherRes] = await Promise.all([
          fetch("/api/admin/classes?limit=100"),
          fetch("/api/admin/teachers?limit=200&role=TEACHER"),
        ]);
        if (cancelled) return;
        if (clsRes.ok) {
          const clsData = await clsRes.json();
          setClasses((clsData.data ?? []).map((c: { id: string; name: string }) => ({ id: c.id, name: c.name })));
        }
        if (teacherRes.ok) {
          const tData = await teacherRes.json();
          const teacherItems: TeacherOption[] = (tData.data ?? [])
            .filter((t: { registered: boolean }) => t.registered)
            .map((t: { id: string; fullName: string | null; googleEmail: string | null }) => ({
              id: t.id,
              fullName: t.fullName ?? "Unknown",
              googleEmail: t.googleEmail,
            }));
          setTeachers(teacherItems);
        }
      } catch {
        if (!cancelled) toast.error("Failed to load data");
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!selectedClassId) return;
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/admin/sections?classId=${selectedClassId}&limit=100`);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        setSections((data.data ?? []).map((s: { id: string; name: string }) => ({ id: s.id, name: s.name })));
      } catch {
        if (!cancelled) toast.error("Failed to load sections");
      }
    }
    load();
    return () => { cancelled = true; };
  }, [selectedClassId]);

  useEffect(() => {
    if (!dialogClassId) return;
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/admin/sections?classId=${dialogClassId}&limit=100`);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        setDialogSections((data.data ?? []).map((s: { id: string; name: string }) => ({ id: s.id, name: s.name })));
      } catch {
        if (!cancelled) toast.error("Failed to load sections");
      }
    }
    load();
    return () => { cancelled = true; };
  }, [dialogClassId]);

  useEffect(() => {
    if (!dialogClassId) return;
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/admin/subjects?classId=${dialogClassId}&limit=100`);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        setDialogSubjects((data.data ?? []).map((s: { id: string; name: string; class: { name: string } | null }) => ({
          id: s.id,
          name: s.name,
          className: s.class?.name ?? "",
        })));
      } catch {
        if (!cancelled) toast.error("Failed to load subjects");
      }
    }
    load();
    return () => { cancelled = true; };
  }, [dialogClassId]);

  const fetchAssignments = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (selectedClassId) params.set("classId", selectedClassId);
      if (selectedSectionId) params.set("sectionId", selectedSectionId);
      if (search) params.set("search", search);
      const res = await fetch(`/api/admin/teacher-assignments?${params}`);
      if (!res.ok) throw new Error();
      const data: RawAssignment[] = await res.json();
      setAssignments(
        data.map((a) => ({
          id: a.id,
          teacherId: a.teacherId,
          subjectId: a.subjectId,
          classId: a.classId,
          sectionId: a.sectionId,
          teacherName: a.teacher.fullName ?? "Unknown",
          teacherEmail: a.teacher.googleEmail,
          subjectName: a.subject.name,
          className: a.class.name,
          sectionName: a.section.name,
        })),
      );
    } catch {
      toast.error("Failed to load assignments");
    }
  }, [selectedClassId, selectedSectionId, search]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      await fetchAssignments();
      if (!cancelled) setLoading(false);
    }
    init();
    return () => { cancelled = true; };
  }, [fetchAssignments]);

  const handleSave = async () => {
    if (!dialogSubjectId || !dialogSectionId || !dialogTeacherId) return;
    setSaving(true);
    try {
      if (editing) {
        const res = await fetch("/api/admin/teacher-assignments", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editing.id, teacherId: dialogTeacherId }),
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error);
        }
        toast.success("Assignment updated");
      } else {
        const res = await fetch("/api/admin/teacher-assignments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            teacherId: dialogTeacherId,
            subjectId: dialogSubjectId,
            classId: dialogClassId,
            sectionId: dialogSectionId,
          }),
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error);
        }
        toast.success("Assignment created");
      }
      setDialogOpen(false);
      setEditing(null);
      resetDialog();
      fetchAssignments();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch("/api/admin/teacher-assignments", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleteTarget.id }),
      });
      if (!res.ok) throw new Error();
      toast.success("Assignment deleted");
      setDeleteTarget(null);
      fetchAssignments();
    } catch {
      toast.error("Failed to delete assignment");
    } finally {
      setDeleting(false);
    }
  };

  const resetDialog = () => {
    setDialogClassId("");
    setDialogSectionId("");
    setDialogSubjectId("");
    setDialogTeacherId("");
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
        <h1 className="text-2xl font-bold">Assign Teachers</h1>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          value={selectedClassId}
          onChange={(e) => {
            setSelectedClassId(e.target.value);
            setSelectedSectionId("");
            setSections([]);
            setSearch("");
          }}
          className="border-input bg-background rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All Classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={selectedSectionId}
          onChange={(e) => {
            setSelectedSectionId(e.target.value);
            setSearch("");
          }}
          disabled={!selectedClassId}
          className="border-input bg-background rounded-md border px-3 py-2 text-sm disabled:opacity-50"
        >
          <option value="">All Sections</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <Input
          placeholder="Search by subject name..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
          }}
          className="max-w-sm"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Teacher Assignments</CardTitle>
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              resetDialog();
              setDialogOpen(true);
            }}
          >
            <Plus className="mr-1 size-4" />
            Assign Teacher
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subject</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Section</TableHead>
                <TableHead>Teacher</TableHead>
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
                      {a.subjectName}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{a.className}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{a.sectionName}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">{a.teacherName}</span>
                        {a.teacherEmail && (
                          <span className="text-muted-foreground text-xs">
                            {a.teacherEmail}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => {
                            setEditing(a);
                            setDialogClassId(a.classId);
                            setDialogSectionId(a.sectionId);
                            setDialogSubjectId(a.subjectId);
                            setDialogTeacherId(a.teacherId);
                            setDialogOpen(true);
                          }}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive size-8"
                          onClick={() => setDeleteTarget(a)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Assignment" : "Assign Teacher"}
            </DialogTitle>
          </DialogHeader>

          {!editing ? (
            <div className="space-y-3">
              <select
                value={dialogClassId}
                onChange={(e) => {
                  setDialogClassId(e.target.value);
                  setDialogSectionId("");
                  setDialogSubjectId("");
                  setDialogSections([]);
                  setDialogSubjects([]);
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
                value={dialogSectionId}
                onChange={(e) => setDialogSectionId(e.target.value)}
                disabled={!dialogClassId}
                className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm disabled:opacity-50"
              >
                <option value="">Select Section</option>
                {dialogSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                value={dialogSubjectId}
                onChange={(e) => setDialogSubjectId(e.target.value)}
                disabled={!dialogClassId}
                className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm disabled:opacity-50"
              >
                <option value="">Select Subject</option>
                {dialogSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex gap-2">
                <Badge variant="secondary">{editing.className}</Badge>
                <Badge variant="outline">{editing.sectionName}</Badge>
              </div>
              <p className="text-muted-foreground text-sm">{editing.subjectName}</p>
            </div>
          )}

          <select
            value={dialogTeacherId}
            onChange={(e) => setDialogTeacherId(e.target.value)}
            className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
          >
            <option value="">Select Teacher</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}{t.googleEmail ? ` (${t.googleEmail})` : ""}
              </option>
            ))}
          </select>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={
                saving ||
                !dialogTeacherId ||
                (!editing && (!dialogClassId || !dialogSectionId || !dialogSubjectId))
              }
            >
              {saving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Assignment</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            Remove <span className="text-foreground font-medium">{deleteTarget?.teacherName}</span> from{" "}
            <span className="text-foreground font-medium">{deleteTarget?.subjectName}</span>? This cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

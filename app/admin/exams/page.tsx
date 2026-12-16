"use client";

import { useState, useEffect } from "react";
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

interface ExamTypeOption {
  id: string;
  name: string;
}

interface ExamItem {
  id: string;
  name: string;
  date: string;
  classId: string;
  className: string;
  isPublished: boolean;
  examType: { id: string; name: string } | null;
  _count: { examMarks: number };
}

export default function ExamsPage() {
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [examTypes, setExamTypes] = useState<ExamTypeOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ExamItem | null>(null);
  const [formName, setFormName] = useState("");
  const [formDate, setFormDate] = useState(() => {
    const d = new Date();
    return d.toISOString().split("T")[0];
  });
  const [formClassId, setFormClassId] = useState("");
  const [formExamTypeId, setFormExamTypeId] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ExamItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const refreshData = async () => {
    try {
      const [examsRes, classesRes, typesRes] = await Promise.all([
        fetch("/api/admin/exams"),
        fetch("/api/admin/classes?limit=100"),
        fetch("/api/admin/exam-types"),
      ]);
      if (examsRes.ok) setExams(await examsRes.json());
      if (classesRes.ok) {
        const cData = await classesRes.json();
        setClasses((cData.data ?? []).map((c: { id: string; name: string }) => ({ id: c.id, name: c.name })));
      }
      if (typesRes.ok) setExamTypes(await typesRes.json());
    } catch {
      toast.error("Failed to load data");
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function init() {
      await refreshData();
      if (!cancelled) setLoading(false);
    }
    init();
    return () => { cancelled = true; };
  }, []);

  const resetForm = () => {
    setFormName("");
    setFormDate(new Date().toISOString().split("T")[0]);
    setFormClassId("");
    setFormExamTypeId("");
  };

  const handleSave = async () => {
    if (!formName.trim() || !formDate || !formClassId) {
      toast.error("Name, date, and class are required");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const res = await fetch("/api/admin/exams", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editing.id,
            name: formName.trim(),
            date: formDate,
            classId: formClassId,
            examTypeId: formExamTypeId || null,
          }),
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error);
        }
        toast.success("Exam updated");
      } else {
        const res = await fetch("/api/admin/exams", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName.trim(),
            date: formDate,
            classId: formClassId,
            examTypeId: formExamTypeId || null,
          }),
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error);
        }
        toast.success("Exam created");
      }
      setDialogOpen(false);
      setEditing(null);
      resetForm();
      refreshData();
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
      const res = await fetch("/api/admin/exams", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleteTarget.id }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success(`"${deleteTarget.name}" deleted`);
      setDeleteTarget(null);
      refreshData();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete");
    } finally {
      setDeleting(false);
    }
  };

  const handleTogglePublish = async (exam: ExamItem) => {
    try {
      const res = await fetch("/api/admin/exams", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: exam.id, isPublished: !exam.isPublished }),
      });
      if (!res.ok) throw new Error();
      toast.success(
        exam.isPublished ? `"${exam.name}" moved to Draft` : `"${exam.name}" Published`,
      );
      refreshData();
    } catch {
      toast.error("Failed to update publish status");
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
        <h1 className="text-2xl font-bold">Exams</h1>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>All Exams</CardTitle>
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              resetForm();
              setDialogOpen(true);
            }}
          >
            <Plus className="mr-1 size-4" />
            Add Exam
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Exam Name</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Exam Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-20">Marks</TableHead>
                <TableHead className="w-20">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {exams.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-muted-foreground text-center"
                  >
                    No exams created yet. Add one to get started.
                  </TableCell>
                </TableRow>
              ) : (
                exams.map((exam) => (
                  <TableRow key={exam.id}>
                    <TableCell className="font-medium">{exam.name}</TableCell>
                    <TableCell>{new Date(exam.date).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{exam.className}</Badge>
                    </TableCell>
                    <TableCell>
                      {exam.examType ? (
                        <Badge variant="outline">{exam.examType.name}</Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(exam)}
                        title="Click to toggle publish status"
                      >
                        <Badge
                          variant={exam.isPublished ? "default" : "secondary"}
                          className={
                            exam.isPublished
                              ? "bg-emerald-600 hover:bg-emerald-700"
                              : ""
                          }
                        >
                          {exam.isPublished ? "Published" : "Draft"}
                        </Badge>
                      </button>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{exam._count.examMarks}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => {
                            setEditing(exam);
                            setFormName(exam.name);
                            setFormDate(exam.date.split("T")[0]);
                            setFormClassId(exam.classId);
                            setFormExamTypeId(exam.examType?.id ?? "");
                            setDialogOpen(true);
                          }}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive size-8"
                          onClick={() => setDeleteTarget(exam)}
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
              {editing ? "Edit Exam" : "Add Exam"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              placeholder="e.g. Mid-term Exam, Final Exam"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
            />
            <Input
              type="date"
              value={formDate}
              onChange={(e) => setFormDate(e.target.value)}
            />
            <select
              value={formClassId}
              onChange={(e) => setFormClassId(e.target.value)}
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
              value={formExamTypeId}
              onChange={(e) => setFormExamTypeId(e.target.value)}
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">No Exam Type</option>
              {examTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving || !formName.trim() || !formDate || !formClassId}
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
            <DialogTitle>Delete Exam</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            Delete <span className="text-foreground font-medium">{deleteTarget?.name}</span>? This
            cannot be undone.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteTarget(null)}
            >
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

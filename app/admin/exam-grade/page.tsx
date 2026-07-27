"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Save, X } from "lucide-react";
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

interface ExamTypeItem {
  id: string;
  name: string;
  _count: { exams: number };
}

interface GradeRule {
  id?: string;
  letter: string;
  minMarks: number;
  maxMarks: number;
  gpaPoints: number | null;
}

interface GradeSystemItem {
  id: string;
  type: string;
  rules: GradeRule[];
}

const DEFAULT_CGPA_RULES: GradeRule[] = [
  { letter: "A+", minMarks: 80, maxMarks: 100, gpaPoints: 4.0 },
  { letter: "A", minMarks: 70, maxMarks: 79.99, gpaPoints: 3.75 },
  { letter: "A-", minMarks: 60, maxMarks: 69.99, gpaPoints: 3.5 },
  { letter: "B+", minMarks: 50, maxMarks: 59.99, gpaPoints: 3.25 },
  { letter: "B", minMarks: 40, maxMarks: 49.99, gpaPoints: 3.0 },
  { letter: "B-", minMarks: 35, maxMarks: 39.99, gpaPoints: 2.75 },
  { letter: "C", minMarks: 30, maxMarks: 34.99, gpaPoints: 2.0 },
  { letter: "D", minMarks: 20, maxMarks: 29.99, gpaPoints: 1.0 },
  { letter: "F", minMarks: 0, maxMarks: 19.99, gpaPoints: 0 },
];

const DEFAULT_GPA_RULES: GradeRule[] = [
  { letter: "A+", minMarks: 80, maxMarks: 100, gpaPoints: 5.0 },
  { letter: "A", minMarks: 70, maxMarks: 79.99, gpaPoints: 4.0 },
  { letter: "A-", minMarks: 60, maxMarks: 69.99, gpaPoints: 3.5 },
  { letter: "B+", minMarks: 50, maxMarks: 59.99, gpaPoints: 3.0 },
  { letter: "B", minMarks: 40, maxMarks: 49.99, gpaPoints: 2.5 },
  { letter: "B-", minMarks: 35, maxMarks: 39.99, gpaPoints: 2.0 },
  { letter: "C", minMarks: 30, maxMarks: 34.99, gpaPoints: 1.5 },
  { letter: "D", minMarks: 20, maxMarks: 29.99, gpaPoints: 1.0 },
  { letter: "F", minMarks: 0, maxMarks: 19.99, gpaPoints: 0 },
];

const DEFAULT_TOTAL_MARK_RULES: GradeRule[] = [
  { letter: "A+", minMarks: 80, maxMarks: 100, gpaPoints: null },
  { letter: "A", minMarks: 70, maxMarks: 79.99, gpaPoints: null },
  { letter: "A-", minMarks: 60, maxMarks: 69.99, gpaPoints: null },
  { letter: "B+", minMarks: 50, maxMarks: 59.99, gpaPoints: null },
  { letter: "B", minMarks: 40, maxMarks: 49.99, gpaPoints: null },
  { letter: "B-", minMarks: 35, maxMarks: 39.99, gpaPoints: null },
  { letter: "C", minMarks: 30, maxMarks: 34.99, gpaPoints: null },
  { letter: "D", minMarks: 20, maxMarks: 29.99, gpaPoints: null },
  { letter: "F", minMarks: 0, maxMarks: 19.99, gpaPoints: null },
];

export default function ExamGradePage() {
  const [examTypes, setExamTypes] = useState<ExamTypeItem[]>([]);
  const [gradeSystems, setGradeSystems] = useState<GradeSystemItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Exam type dialog
  const [typeDialogOpen, setTypeDialogOpen] = useState(false);
  const [editingType, setEditingType] = useState<ExamTypeItem | null>(null);
  const [typeName, setTypeName] = useState("");
  const [savingType, setSavingType] = useState(false);

  // Delete type dialog
  const [deleteTypeTarget, setDeleteTypeTarget] = useState<ExamTypeItem | null>(null);
  const [deletingType, setDeletingType] = useState(false);

  // Grade system dialog
  const [gradeDialogOpen, setGradeDialogOpen] = useState(false);
  const [editingSystem, setEditingSystem] = useState<GradeSystemItem | null>(null);
  const [editRules, setEditRules] = useState<GradeRule[]>([]);
  const [savingGrade, setSavingGrade] = useState(false);

  // Delete grade dialog
  const [deleteGradeTarget, setDeleteGradeTarget] = useState<GradeSystemItem | null>(null);
  const [deletingGrade, setDeletingGrade] = useState(false);

  // Create grade dialog
  const [createGradeDialogOpen, setCreateGradeDialogOpen] = useState(false);
  const [createGradeType, setCreateGradeType] = useState<"CGPA" | "GPA" | "TOTAL_MARK">("CGPA");

  const loadData = async () => {
    try {
      const [typesRes, gradesRes] = await Promise.all([
        fetch("/api/admin/exam-types"),
        fetch("/api/admin/grade-systems"),
      ]);
      if (typesRes.ok) setExamTypes(await typesRes.json());
      if (gradesRes.ok) setGradeSystems(await gradesRes.json());
    } catch {
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [typesRes, gradesRes] = await Promise.all([
          fetch("/api/admin/exam-types"),
          fetch("/api/admin/grade-systems"),
        ]);
        if (cancelled) return;
        if (typesRes.ok) setExamTypes(await typesRes.json());
        if (gradesRes.ok) setGradeSystems(await gradesRes.json());
      } catch {
        if (!cancelled) toast.error("Failed to load data");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => { cancelled = true; };
  }, []);

  // ─── Exam Type CRUD ───

  const handleSaveType = async () => {
    if (!typeName.trim()) return;
    setSavingType(true);
    try {
      if (editingType) {
        const res = await fetch("/api/admin/exam-types", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editingType.id, name: typeName.trim() }),
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error);
        }
        toast.success("Exam type updated");
      } else {
        const res = await fetch("/api/admin/exam-types", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: typeName.trim() }),
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error);
        }
        toast.success("Exam type created");
      }
      setTypeDialogOpen(false);
      setEditingType(null);
      setTypeName("");
      loadData();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSavingType(false);
    }
  };

  const handleDeleteType = async () => {
    if (!deleteTypeTarget) return;
    setDeletingType(true);
    try {
      const res = await fetch("/api/admin/exam-types", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleteTypeTarget.id }),
      });
      if (!res.ok) throw new Error();
      toast.success(`"${deleteTypeTarget.name}" deleted`);
      setDeleteTypeTarget(null);
      loadData();
    } catch {
      toast.error("Failed to delete exam type");
    } finally {
      setDeletingType(false);
    }
  };

  // ─── Grade System CRUD ───

  const handleCreateGradeSystem = async () => {
    const defaults =
      createGradeType === "CGPA"
        ? DEFAULT_CGPA_RULES
        : createGradeType === "GPA"
          ? DEFAULT_GPA_RULES
          : DEFAULT_TOTAL_MARK_RULES;

    setSavingGrade(true);
    try {
      const res = await fetch("/api/admin/grade-systems", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: createGradeType, rules: defaults }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success(`${createGradeType} grade system created`);
      setCreateGradeDialogOpen(false);
      loadData();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to create");
    } finally {
      setSavingGrade(false);
    }
  };

  const handleSaveGrade = async () => {
    if (!editingSystem) return;
    setSavingGrade(true);
    try {
      const res = await fetch("/api/admin/grade-systems", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingSystem.id, rules: editRules }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success("Grade system updated");
      setGradeDialogOpen(false);
      setEditingSystem(null);
      loadData();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSavingGrade(false);
    }
  };

  const handleDeleteGrade = async () => {
    if (!deleteGradeTarget) return;
    setDeletingGrade(true);
    try {
      const res = await fetch("/api/admin/grade-systems", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleteGradeTarget.id }),
      });
      if (!res.ok) throw new Error();
      toast.success(`${deleteGradeTarget.type} grade system deleted`);
      setDeleteGradeTarget(null);
      loadData();
    } catch {
      toast.error("Failed to delete grade system");
    } finally {
      setDeletingGrade(false);
    }
  };

  const updateEditRule = (
    index: number,
    field: keyof GradeRule,
    value: string | number | null,
  ) => {
    setEditRules((prev) =>
      prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)),
    );
  };

  const addEditRule = () => {
    setEditRules((prev) => [
      ...prev,
      { letter: "", minMarks: 0, maxMarks: 100, gpaPoints: null },
    ]);
  };

  const removeEditRule = (index: number) => {
    setEditRules((prev) => prev.filter((_, i) => i !== index));
  };

  const existingTypes = gradeSystems.map((g) => g.type);
  const availableTypes = (["CGPA", "GPA", "TOTAL_MARK"] as const).filter(
    (t) => !existingTypes.includes(t),
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground text-sm">Loading...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Exam & Grade</h1>

      {/* ═══ EXAM TYPES ═══ */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Exam Types</CardTitle>
          <Button
            size="sm"
            onClick={() => {
              setEditingType(null);
              setTypeName("");
              setTypeDialogOpen(true);
            }}
          >
            <Plus className="mr-1 size-4" />
            Add Type
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Exam Type Name</TableHead>
                <TableHead className="w-28">Exams</TableHead>
                <TableHead className="w-20">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {examTypes.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={3}
                    className="text-muted-foreground text-center"
                  >
                    No exam types yet
                  </TableCell>
                </TableRow>
              ) : (
                examTypes.map((et) => (
                  <TableRow key={et.id}>
                    <TableCell className="font-medium">{et.name}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{et._count.exams}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => {
                            setEditingType(et);
                            setTypeName(et.name);
                            setTypeDialogOpen(true);
                          }}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive size-8"
                          onClick={() => setDeleteTypeTarget(et)}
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

      {/* ═══ GRADE SYSTEMS ═══ */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Grade Systems</h2>
          {availableTypes.length > 0 && (
            <Button
              size="sm"
              onClick={() => {
                setCreateGradeType(availableTypes[0]);
                setCreateGradeDialogOpen(true);
              }}
            >
              <Plus className="mr-1 size-4" />
              Add Grade System
            </Button>
          )}
        </div>

        {gradeSystems.length === 0 ? (
          <Card>
            <CardContent className="py-10">
              <p className="text-muted-foreground text-center text-sm">
                No grade systems configured. Click &quot;Add Grade System&quot; to
                set up CGPA, GPA, or Total Mark grading.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {gradeSystems.map((gs) => (
              <Card key={gs.id}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-base">
                    <Badge variant={gs.type === "CGPA" ? "default" : gs.type === "GPA" ? "secondary" : "outline"}>
                      {gs.type}
                    </Badge>
                  </CardTitle>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={() => {
                        setEditingSystem(gs);
                        setEditRules(
                          gs.rules.map((r) => ({ ...r })),
                        );
                        setGradeDialogOpen(true);
                      }}
                    >
                      <Pencil className="size-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive size-7"
                      onClick={() => setDeleteGradeTarget(gs)}
                    >
                      <Trash2 className="size-3" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="py-1 text-xs">Grade</TableHead>
                        <TableHead className="py-1 text-xs">Min%</TableHead>
                        <TableHead className="py-1 text-xs">Max%</TableHead>
                        {gs.type !== "TOTAL_MARK" && (
                          <TableHead className="py-1 text-xs">Points</TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {gs.rules.map((rule, i) => (
                        <TableRow key={i}>
                          <TableCell className="py-1 text-xs font-medium">
                            {rule.letter}
                          </TableCell>
                          <TableCell className="py-1 text-xs">
                            {rule.minMarks}
                          </TableCell>
                          <TableCell className="py-1 text-xs">
                            {rule.maxMarks}
                          </TableCell>
                          {gs.type !== "TOTAL_MARK" && (
                            <TableCell className="py-1 text-xs">
                              {rule.gpaPoints}
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* ═══ EXAM TYPE DIALOG ═══ */}
      <Dialog open={typeDialogOpen} onOpenChange={setTypeDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {editingType ? "Edit Exam Type" : "Add Exam Type"}
            </DialogTitle>
          </DialogHeader>
          <Input
            placeholder="e.g. Mid-term, Final, Quiz"
            value={typeName}
            onChange={(e) => setTypeName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSaveType();
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setTypeDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveType}
              disabled={savingType || !typeName.trim()}
            >
              {savingType ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ DELETE TYPE DIALOG ═══ */}
      <Dialog
        open={!!deleteTypeTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTypeTarget(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Exam Type</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            Delete <span className="text-foreground font-medium">{deleteTypeTarget?.name}</span>? This
            cannot be undone.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteTypeTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={deletingType}
              onClick={handleDeleteType}
            >
              {deletingType ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ CREATE GRADE SYSTEM DIALOG ═══ */}
      <Dialog open={createGradeDialogOpen} onOpenChange={setCreateGradeDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Grade System</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            Select a grading system type. Default rules will be created which you can edit later.
          </p>
          <select
            value={createGradeType}
            onChange={(e) =>
              setCreateGradeType(e.target.value as "CGPA" | "GPA" | "TOTAL_MARK")
            }
            className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
          >
            {availableTypes.map((t) => (
              <option key={t} value={t}>
                {t === "CGPA" ? "CGPA (out of 4.0)" : t === "GPA" ? "GPA (out of 5.0)" : "Total Mark (Percentage)"}
              </option>
            ))}
          </select>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCreateGradeDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleCreateGradeSystem} disabled={savingGrade}>
              {savingGrade ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ EDIT GRADE SYSTEM DIALOG ═══ */}
      <Dialog open={gradeDialogOpen} onOpenChange={setGradeDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Edit {editingSystem?.type} Grade Rules
            </DialogTitle>
          </DialogHeader>
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Grade</TableHead>
                  <TableHead className="text-xs">Min %</TableHead>
                  <TableHead className="text-xs">Max %</TableHead>
                  {editingSystem?.type !== "TOTAL_MARK" && (
                    <TableHead className="text-xs">Points</TableHead>
                  )}
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {editRules.map((rule, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <Input
                        value={rule.letter}
                        onChange={(e) => updateEditRule(i, "letter", e.target.value)}
                        className="h-8 text-xs"
                        placeholder="A+"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        value={rule.minMarks}
                        onChange={(e) =>
                          updateEditRule(i, "minMarks", parseFloat(e.target.value) || 0)
                        }
                        className="h-8 text-xs"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        value={rule.maxMarks}
                        onChange={(e) =>
                          updateEditRule(i, "maxMarks", parseFloat(e.target.value) || 0)
                        }
                        className="h-8 text-xs"
                      />
                    </TableCell>
                    {editingSystem?.type !== "TOTAL_MARK" && (
                      <TableCell>
                        <Input
                          type="number"
                          step="0.25"
                          value={rule.gpaPoints ?? ""}
                          onChange={(e) =>
                            updateEditRule(
                              i,
                              "gpaPoints",
                              e.target.value === "" ? null : parseFloat(e.target.value),
                            )
                          }
                          className="h-8 text-xs"
                          placeholder="—"
                        />
                      </TableCell>
                    )}
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive size-7"
                        onClick={() => removeEditRule(i)}
                      >
                        <X className="size-3" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Button variant="outline" size="sm" onClick={addEditRule}>
              <Plus className="mr-1 size-3" />
              Add Rule
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGradeDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveGrade} disabled={savingGrade}>
              <Save className="mr-1 size-4" />
              {savingGrade ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ DELETE GRADE DIALOG ═══ */}
      <Dialog
        open={!!deleteGradeTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteGradeTarget(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Grade System</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            Delete the <span className="text-foreground font-medium">{deleteGradeTarget?.type}</span> grade
            system? This cannot be undone.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteGradeTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={deletingGrade}
              onClick={handleDeleteGrade}
            >
              {deletingGrade ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

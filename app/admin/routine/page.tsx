"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Plus, Trash2, CalendarDays, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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

interface RoutineItem {
  id: string;
  classId: string;
  sectionId: string;
  className: string;
  sectionName: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
}

interface ClassOption { id: string; name: string }
interface SectionOption { id: string; name: string; classId: string }
interface SubjectOption { id: string; name: string }
interface TeacherOption { id: string; googleEmail: string | null; role: string }

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function formatTime(timeStr: string): string {
  const parts = timeStr.split(":");
  const h = parseInt(parts[0] ?? "0", 10);
  const m = parts[1] ?? "00";
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 || 12;
  return `${hour12}:${m} ${period}`;
}

const TIME_OPTIONS = [
  "07:00", "07:30", "08:00", "08:30", "09:00", "09:30",
  "10:00", "10:30", "11:00", "11:30", "12:00", "12:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30", "17:00",
];

export default function AdminRoutinePage() {
  const [routines, setRoutines] = useState<RoutineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterClassId, setFilterClassId] = useState("ALL");
  const [filterSectionId, setFilterSectionId] = useState("ALL");
  const [filterDay, setFilterDay] = useState("ALL");
  const [refreshKey, setRefreshKey] = useState(0);

  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RoutineItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [newClassId, setNewClassId] = useState("");
  const [newSectionId, setNewSectionId] = useState("");
  const [newDay, setNewDay] = useState("");
  const [newStartTime, setNewStartTime] = useState("");
  const [newEndTime, setNewEndTime] = useState("");
  const [newSubjectId, setNewSubjectId] = useState("");
  const [newTeacherId, setNewTeacherId] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const [classesRes, sectionsRes, teachersRes] = await Promise.all([
        fetch("/api/admin/classes?limit=100"),
        fetch("/api/admin/sections?limit=100"),
        fetch("/api/admin/teachers?limit=100"),
      ]);
      if (cancelled) return;
      const [classesData, sectionsData, teachersData] = await Promise.all([
        classesRes.json(),
        sectionsRes.json(),
        teachersRes.json(),
      ]);
      setClasses(classesData.data ?? []);
      setSections(sectionsData.data ?? []);
      setTeachers(teachersData.data ?? []);
      setLoading(false);
    }
    init();
    return () => { cancelled = true; };
  }, []);

  // Fetch subjects when class is selected
  useEffect(() => {
    if (!newClassId) return;
    let cancelled = false;
    async function load() {
      const res = await fetch(`/api/admin/subjects?limit=100&classId=${newClassId}`);
      if (!res.ok || cancelled) return;
      const data = await res.json();
      if (!cancelled) setSubjects(data.data ?? []);
    }
    load();
    return () => { cancelled = true; };
  }, [newClassId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const params = new URLSearchParams();
        if (filterClassId !== "ALL") params.set("classId", filterClassId);
        if (filterSectionId !== "ALL") params.set("sectionId", filterSectionId);
        if (filterDay !== "ALL") params.set("dayOfWeek", filterDay);
        const res = await fetch(`/api/admin/routine?${params.toString()}`);
        if (!res.ok || cancelled) return;
        setRoutines(await res.json());
      } catch {
        if (!cancelled) toast.error("Failed to load routine");
      }
    }
    if (!loading) load();
    return () => { cancelled = true; };
  }, [loading, filterClassId, filterSectionId, filterDay, refreshKey]);

  const filteredSections = sections.filter(
    (s) => !newClassId || s.classId === newClassId,
  );

  const handleCreate = async () => {
    if (!newClassId || !newSectionId || !newDay || !newStartTime || !newEndTime || !newSubjectId || !newTeacherId) {
      toast.error("All fields are required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/routine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: newClassId,
          sectionId: newSectionId,
          dayOfWeek: parseInt(newDay, 10),
          startTime: newStartTime,
          endTime: newEndTime,
          subjectId: newSubjectId,
          teacherId: newTeacherId,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Failed to create");
      }
      toast.success("Routine entry added");
      setCreateOpen(false);
      resetForm();
      setRefreshKey((k) => k + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to create routine entry");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/routine/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("Entry removed");
      setDeleteOpen(false);
      setDeleteTarget(null);
      setRefreshKey((k) => k + 1);
    } catch {
      toast.error("Failed to remove entry");
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setNewClassId("");
    setNewSectionId("");
    setNewDay("");
    setNewStartTime("");
    setNewEndTime("");
    setNewSubjectId("");
    setNewTeacherId("");
  };

  // Group by class/section for display
  const groupedByClass = new Map<string, Map<string, RoutineItem[]>>();
  for (const r of routines) {
    const classMap = groupedByClass.get(r.className) ?? new Map();
    const items = classMap.get(r.sectionName) ?? [];
    items.push(r);
    classMap.set(r.sectionName, items);
    groupedByClass.set(r.className, classMap);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground text-sm">Loading routine builder...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Class Routine Builder</h1>
        <Button onClick={() => { resetForm(); setCreateOpen(true); }}>
          <Plus className="mr-1 size-4" /> Add Period
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="text-muted-foreground mb-1 block text-xs">Class</label>
          <Select value={filterClassId} onValueChange={(v) => { setFilterClassId(v); setFilterSectionId("ALL"); }}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Classes</SelectItem>
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-muted-foreground mb-1 block text-xs">Section</label>
          <Select value={filterSectionId} onValueChange={setFilterSectionId}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Sections</SelectItem>
              {sections
                .filter((s) => filterClassId === "ALL" || s.classId === filterClassId)
                .map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-muted-foreground mb-1 block text-xs">Day</label>
          <Select value={filterDay} onValueChange={setFilterDay}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Days</SelectItem>
              {DAYS.map((d, i) => (
                <SelectItem key={i} value={String(i)}>{d}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Routine display grouped by class */}
      {routines.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <CalendarDays className="mx-auto mb-3 size-8 text-muted-foreground" />
            <p className="text-muted-foreground text-sm">
              No routine entries found. Click &ldquo;Add Period&rdquo; to start building the schedule.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {Array.from(groupedByClass.entries()).map(([className, sectionMap]) => (
            <Card key={className}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{className}</CardTitle>
              </CardHeader>
              <CardContent>
                {Array.from(sectionMap.entries()).map(([sectionName, items]) => (
                  <div key={sectionName} className="mb-4 last:mb-0">
                    <p className="text-muted-foreground mb-2 text-xs font-medium uppercase tracking-wide">
                      Section: {sectionName}
                    </p>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Day</TableHead>
                          <TableHead>Time</TableHead>
                          <TableHead>Subject</TableHead>
                          <TableHead>Teacher</TableHead>
                          <TableHead className="w-20"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {items.map((r) => (
                          <TableRow key={r.id}>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">
                                {DAYS[r.dayOfWeek]}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono text-sm">
                              {formatTime(r.startTime)} — {formatTime(r.endTime)}
                            </TableCell>
                            <TableCell className="font-medium">{r.subjectName}</TableCell>
                            <TableCell className="text-muted-foreground text-sm">
                              {r.teacherName === "—" ? "—" : r.teacherName.split("@")[0]}
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive size-8"
                                onClick={() => { setDeleteTarget(r); setDeleteOpen(true); }}
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Routine Period</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-muted-foreground mb-1 block text-xs">Class</label>
                <Select value={newClassId} onValueChange={(v) => { setNewClassId(v); setNewSectionId(""); setNewSubjectId(""); setSubjects([]); }}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-muted-foreground mb-1 block text-xs">Section</label>
                <Select value={newSectionId} onValueChange={setNewSectionId} disabled={!newClassId}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {filteredSections.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-muted-foreground mb-1 block text-xs">Day of Week</label>
              <Select value={newDay} onValueChange={setNewDay}>
                <SelectTrigger><SelectValue placeholder="Select day" /></SelectTrigger>
                <SelectContent>
                  {DAYS.map((d, i) => (
                    <SelectItem key={i} value={String(i)}>{d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-muted-foreground mb-1 block text-xs">Start Time</label>
                <Select value={newStartTime} onValueChange={setNewStartTime}>
                  <SelectTrigger><SelectValue placeholder="Start" /></SelectTrigger>
                  <SelectContent>
                    {TIME_OPTIONS.map((t) => (
                      <SelectItem key={t} value={t}>{formatTime(t)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-muted-foreground mb-1 block text-xs">End Time</label>
                <Select value={newEndTime} onValueChange={setNewEndTime}>
                  <SelectTrigger><SelectValue placeholder="End" /></SelectTrigger>
                  <SelectContent>
                    {TIME_OPTIONS.filter((t) => !newStartTime || t > newStartTime).map((t) => (
                      <SelectItem key={t} value={t}>{formatTime(t)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-muted-foreground mb-1 block text-xs">Subject</label>
              <Select value={newSubjectId} onValueChange={setNewSubjectId}>
                <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                <SelectContent>
                  {subjects.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-muted-foreground mb-1 block text-xs">Teacher</label>
              <Select value={newTeacherId} onValueChange={setNewTeacherId}>
                <SelectTrigger><SelectValue placeholder="Select teacher" /></SelectTrigger>
                <SelectContent>
                  {teachers.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.googleEmail ?? t.id} ({t.role === "HEADTEACHER" ? "Headteacher" : "Teacher"})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-start gap-2 rounded-md border border-yellow-200 bg-yellow-50 p-3 dark:border-yellow-800 dark:bg-yellow-950">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-yellow-600" />
              <p className="text-xs text-yellow-700 dark:text-yellow-300">
                The system will prevent scheduling conflicts: a teacher cannot be in two places at once, and a class/section cannot have overlapping periods.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving}>
              {saving ? "Adding..." : "Add Period"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Period</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            Remove {deleteTarget?.subjectName} ({DAYS[deleteTarget?.dayOfWeek ?? 0]}) from{" "}
            {deleteTarget?.className} - {deleteTarget?.sectionName}?
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={saving}>
              {saving ? "Removing..." : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

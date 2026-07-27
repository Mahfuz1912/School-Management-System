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

interface ClassItem {
  id: string;
  name: string;
  createdAt: string;
}

interface SectionItem {
  id: string;
  name: string;
  classId: string;
  class: ClassItem;
  createdAt: string;
}

interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  totalPages: number;
}

export default function ClassesPage() {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [classPage, setClassPage] = useState(1);
  const [classTotal, setClassTotal] = useState(0);
  const [sectionPage, setSectionPage] = useState(1);
  const [sectionTotal, setSectionTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [classDialogOpen, setClassDialogOpen] = useState(false);
  const [sectionDialogOpen, setSectionDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassItem | null>(null);
  const [editingSection, setEditingSection] = useState<SectionItem | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "class" | "section";
    id: string;
    name: string;
  } | null>(null);

  const [className, setClassName] = useState("");
  const [sectionName, setSectionName] = useState("");
  const [sectionClassId, setSectionClassId] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchClasses = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/admin/classes?page=${classPage}&limit=20&search=${search}`,
      );
      if (!res.ok) throw new Error();
      const data: PaginatedResponse<ClassItem> = await res.json();
      setClasses(data.data);
      setClassTotal(data.totalPages);
    } catch {
      toast.error("Failed to load classes");
    }
  }, [classPage, search]);

  const fetchSections = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/admin/sections?page=${sectionPage}&limit=20`,
      );
      if (!res.ok) throw new Error();
      const data: PaginatedResponse<SectionItem> = await res.json();
      setSections(data.data);
      setSectionTotal(data.totalPages);
    } catch {
      toast.error("Failed to load sections");
    }
  }, [sectionPage]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      await Promise.all([fetchClasses(), fetchSections()]);
      if (!cancelled) setLoading(false);
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [fetchClasses, fetchSections]);

  const handleSaveClass = async () => {
    if (!className.trim()) return;
    setSaving(true);
    try {
      const method = editingClass ? "PUT" : "POST";
      const url = editingClass
        ? `/api/admin/classes/${editingClass.id}`
        : "/api/admin/classes";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: className.trim() }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success(editingClass ? "Class updated" : "Class created");
      setClassDialogOpen(false);
      setEditingClass(null);
      setClassName("");
      fetchClasses();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save class");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSection = async () => {
    if (!sectionName.trim() || !sectionClassId) return;
    setSaving(true);
    try {
      const method = editingSection ? "PUT" : "POST";
      const url = editingSection
        ? `/api/admin/sections/${editingSection.id}`
        : "/api/admin/sections";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: sectionName.trim(),
          classId: sectionClassId,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success(editingSection ? "Section updated" : "Section created");
      setSectionDialogOpen(false);
      setEditingSection(null);
      setSectionName("");
      setSectionClassId("");
      fetchSections();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save section");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const url =
        deleteTarget.type === "class"
          ? `/api/admin/classes/${deleteTarget.id}`
          : `/api/admin/sections/${deleteTarget.id}`;
      const res = await fetch(url, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success(
        `${deleteTarget.type === "class" ? "Class" : "Section"} deleted`,
      );
      setDeleteDialogOpen(false);
      setDeleteTarget(null);
      fetchClasses();
      fetchSections();
    } catch {
      toast.error("Failed to delete");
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
        <h1 className="text-2xl font-bold">Classes & Sections</h1>
      </div>

      <Input
        placeholder="Search classes..."
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setClassPage(1);
        }}
        className="max-w-sm"
      />

      {/* Classes Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Classes</CardTitle>
          <Button
            size="sm"
            onClick={() => {
              setEditingClass(null);
              setClassName("");
              setClassDialogOpen(true);
            }}
          >
            <Plus className="mr-1 size-4" />
            Add Class
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="w-24">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {classes.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={2}
                    className="text-muted-foreground text-center"
                  >
                    No classes found
                  </TableCell>
                </TableRow>
              ) : (
                classes.map((cls) => (
                  <TableRow key={cls.id}>
                    <TableCell className="font-medium">{cls.name}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => {
                            setEditingClass(cls);
                            setClassName(cls.name);
                            setClassDialogOpen(true);
                          }}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive size-8"
                          onClick={() => {
                            setDeleteTarget({
                              type: "class",
                              id: cls.id,
                              name: cls.name,
                            });
                            setDeleteDialogOpen(true);
                          }}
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
          {classTotal > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                disabled={classPage <= 1}
                onClick={() => setClassPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="text-muted-foreground text-sm">
                Page {classPage} of {classTotal}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={classPage >= classTotal}
                onClick={() => setClassPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sections Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Sections</CardTitle>
          <Button
            size="sm"
            onClick={() => {
              setEditingSection(null);
              setSectionName("");
              setSectionClassId(classes[0]?.id ?? "");
              setSectionDialogOpen(true);
            }}
          >
            <Plus className="mr-1 size-4" />
            Add Section
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Class</TableHead>
                <TableHead className="w-24">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sections.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={3}
                    className="text-muted-foreground text-center"
                  >
                    No sections found
                  </TableCell>
                </TableRow>
              ) : (
                sections.map((sec) => (
                  <TableRow key={sec.id}>
                    <TableCell className="font-medium">{sec.name}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{sec.class.name}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => {
                            setEditingSection(sec);
                            setSectionName(sec.name);
                            setSectionClassId(sec.classId);
                            setSectionDialogOpen(true);
                          }}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive size-8"
                          onClick={() => {
                            setDeleteTarget({
                              type: "section",
                              id: sec.id,
                              name: sec.name,
                            });
                            setDeleteDialogOpen(true);
                          }}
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
          {sectionTotal > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                disabled={sectionPage <= 1}
                onClick={() => setSectionPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="text-muted-foreground text-sm">
                Page {sectionPage} of {sectionTotal}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={sectionPage >= sectionTotal}
                onClick={() => setSectionPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Class Dialog */}
      <Dialog open={classDialogOpen} onOpenChange={setClassDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingClass ? "Edit Class" : "Add Class"}
            </DialogTitle>
          </DialogHeader>
          <Input
            placeholder="e.g. Class 1"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setClassDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveClass} disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Section Dialog */}
      <Dialog open={sectionDialogOpen} onOpenChange={setSectionDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingSection ? "Edit Section" : "Add Section"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="e.g. Section A"
              value={sectionName}
              onChange={(e) => setSectionName(e.target.value)}
            />
            <select
              value={sectionClassId}
              onChange={(e) => setSectionClassId(e.target.value)}
              className="border-input bg-background rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Select a class</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSectionDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleSaveSection} disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {deleteTarget?.type}</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            Are you sure you want to delete &ldquo;{deleteTarget?.name}&rdquo;?
            This action cannot be undone.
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
              {saving ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

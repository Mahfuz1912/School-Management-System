"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Pencil } from "lucide-react";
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

interface TeacherItem {
  id: string;
  fullName: string | null;
  phone: string | null;
  googleEmail: string | null;
  role: string;
  registered: boolean;
}

interface PaginatedResponse {
  data: TeacherItem[];
  total: number;
  page: number;
  totalPages: number;
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Admin",
  HEADTEACHER: "Head Teacher",
  TEACHER: "Teacher",
};

const ROLE_VARIANT: Record<string, "default" | "secondary" | "destructive"> = {
  ADMIN: "destructive",
  HEADTEACHER: "default",
  TEACHER: "secondary",
};

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState("");
  const [loading, setLoading] = useState(true);

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TeacherItem | null>(null);
  const [editTarget, setEditTarget] = useState<TeacherItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteAllDialogOpen, setDeleteAllDialogOpen] = useState(false);
  const [deleteAllLoading, setDeleteAllLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [addName, setAddName] = useState("");
  const [addPhone, setAddPhone] = useState("");
  const [addEmail, setAddEmail] = useState("");
  const [addRole, setAddRole] = useState("TEACHER");

  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const params = new URLSearchParams({
          page: page.toString(),
          limit: "20",
        });
        if (search) params.set("search", search);
        if (filterRole) params.set("role", filterRole);
        const res = await fetch(`/api/admin/teachers?${params}`);
        if (!res.ok || cancelled) return;
        const data: PaginatedResponse = await res.json();
        setTeachers(data.data);
        setTotalPages(data.totalPages);
      } catch {
        if (!cancelled) toast.error("Failed to load teachers");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [page, search, filterRole, refreshKey]);

  const handleAdd = async () => {
    if (!addName.trim() || !addPhone.trim() || !addEmail.trim()) {
      toast.error("Name, phone, and email are required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/teachers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: addName.trim(),
          phone: addPhone.trim(),
          googleEmail: addEmail.trim(),
          role: addRole,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success("Staff added");
      setAddDialogOpen(false);
      setAddName("");
      setAddPhone("");
      setAddEmail("");
      setAddRole("TEACHER");
      setPage(1);
      setRefreshKey((k) => k + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to add staff");
    } finally {
      setSaving(false);
    }
  };

  const openEditDialog = (teacher: TeacherItem) => {
    setEditTarget(teacher);
    setEditName(teacher.fullName ?? "");
    setEditPhone(teacher.phone ?? "");
    setEditEmail(teacher.googleEmail ?? "");
    setEditRole(teacher.role);
    setEditDialogOpen(true);
  };

  const handleEdit = async () => {
    if (!editTarget) return;
    if (!editName.trim() || !editPhone.trim() || !editEmail.trim()) {
      toast.error("Name, phone, and email are required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/teachers/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: editName.trim(),
          phone: editPhone.trim(),
          googleEmail: editEmail.trim(),
          role: editRole,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success("Staff updated");
      setEditDialogOpen(false);
      setEditTarget(null);
      setPage(1);
      setRefreshKey((k) => k + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to update staff");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/teachers/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to remove staff");
      }
      toast.success("Staff removed");
      setDeleteDialogOpen(false);
      setDeleteTarget(null);
      setPage(1);
      setRefreshKey((k) => k + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to remove staff");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAll = async () => {
    setDeleteAllLoading(true);
    try {
      const res = await fetch("/api/admin/teachers/all", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`Deleted ${data.deleted} staff members`);
      setDeleteAllDialogOpen(false);
      setPage(1);
      setRefreshKey((k) => k + 1);
    } catch {
      toast.error("Failed to delete staff");
    } finally {
      setDeleteAllLoading(false);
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
        <h1 className="text-2xl font-bold">Staff Management</h1>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search by name, email, or phone..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="max-w-sm"
        />
        <select
          value={filterRole}
          onChange={(e) => {
            setFilterRole(e.target.value);
            setPage(1);
          }}
          className="border-input bg-background rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All Roles</option>
          <option value="ADMIN">Admin</option>
          <option value="HEADTEACHER">Head Teacher</option>
          <option value="TEACHER">Teacher</option>
        </select>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>All Staff</CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setDeleteAllDialogOpen(true)}
            >
              <Trash2 className="mr-1 size-4" />
              Delete All
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setAddName("");
                setAddPhone("");
                setAddEmail("");
                setAddRole("TEACHER");
                setAddDialogOpen(true);
              }}
            >
              <Plus className="mr-1 size-4" />
              Add Staff
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-20">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {teachers.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="text-muted-foreground text-center"
                  >
                    No staff found
                  </TableCell>
                </TableRow>
              ) : (
                teachers.map((teacher) => (
                  <TableRow key={teacher.id}>
                    <TableCell className="font-medium">
                      {teacher.fullName ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {teacher.phone ?? "—"}
                    </TableCell>
                    <TableCell className="text-sm">
                      {teacher.googleEmail ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={ROLE_VARIANT[teacher.role] ?? "secondary"}>
                        {ROLE_LABELS[teacher.role] ?? teacher.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={teacher.registered ? "default" : "outline"}>
                        {teacher.registered ? "Registered" : "Pending"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => openEditDialog(teacher)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive size-8"
                          onClick={() => {
                            setDeleteTarget(teacher);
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
            <DialogTitle>Add Staff</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Full Name"
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
            />
            <Input
              placeholder="Phone Number"
              value={addPhone}
              onChange={(e) => setAddPhone(e.target.value)}
            />
            <Input
              type="email"
              placeholder="Google Email"
              value={addEmail}
              onChange={(e) => setAddEmail(e.target.value)}
            />
            <select
              value={addRole}
              onChange={(e) => setAddRole(e.target.value)}
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="TEACHER">Teacher</option>
              <option value="HEADTEACHER">Head Teacher</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAdd} disabled={saving}>
              {saving ? "Adding..." : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Staff</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Full Name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
            <Input
              placeholder="Phone Number"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
            />
            <Input
              type="email"
              placeholder="Google Email"
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
            />
            <select
              value={editRole}
              onChange={(e) => setEditRole(e.target.value)}
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="TEACHER">Teacher</option>
              <option value="HEADTEACHER">Head Teacher</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleEdit} disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Staff</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            Are you sure you want to remove{" "}
            <span className="font-medium">
              {deleteTarget?.fullName ?? deleteTarget?.googleEmail}
            </span>
            ?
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

      {/* Delete All Dialog */}
      <Dialog open={deleteAllDialogOpen} onOpenChange={setDeleteAllDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete All Staff</DialogTitle>
          </DialogHeader>
          <p className="text-sm">
            This will <span className="font-bold">permanently delete</span> all
            Head Teacher and Teacher accounts. This action cannot be undone.
          </p>
          <p className="text-muted-foreground text-sm">
            Admin accounts will <span className="font-medium">not</span> be
            affected.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteAllDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteAll}
              disabled={deleteAllLoading}
            >
              {deleteAllLoading ? "Deleting..." : "Yes, Delete All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

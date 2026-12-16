"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

interface NoticeItem {
  id: string;
  title: string;
  body: string;
  targetRole?: "ALL" | "STAFF" | "TEACHER" | "STUDENT";
  postedBy: string;
  postedByRole: string;
  createdAt: string;
}

interface PaginatedResponse {
  data: NoticeItem[];
  total: number;
  page: number;
  totalPages: number;
}

export default function HeadteacherNoticesPage() {
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NoticeItem | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [targetRole, setTargetRole] = useState<"ALL" | "STAFF" | "TEACHER" | "STUDENT">("ALL");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/headteacher/notices?page=${page}&limit=20`);
        if (!res.ok || cancelled) return;
        const data: PaginatedResponse = await res.json();
        if (cancelled) return;
        setNotices(data.data);
        setTotalPages(data.totalPages);
      } catch {
        if (!cancelled) toast.error("Failed to load notices");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [page]);

  const handleCreate = async () => {
    if (!title.trim() || !body.trim()) {
      toast.error("Title and body are required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/headteacher/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, targetRole }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success("Notice posted");
      setCreateOpen(false);
      setTitle("");
      setBody("");
      setTargetRole("ALL");
      fetchNotices();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to create notice");
    } finally {
      setSaving(false);
    }
  };

  const fetchNotices = useCallback(async () => {
    try {
      const res = await fetch(`/api/headteacher/notices?page=${page}&limit=20`);
      if (!res.ok) throw new Error();
      const data: PaginatedResponse = await res.json();
      setNotices(data.data);
      setTotalPages(data.totalPages);
    } catch {
      toast.error("Failed to load notices");
    }
  }, [page]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/headteacher/notices/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      toast.success("Notice deleted");
      setDeleteOpen(false);
      setDeleteTarget(null);
      fetchNotices();
    } catch {
      toast.error("Failed to delete notice");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground text-sm">Loading notices...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Notice Board</h1>
        <Button onClick={() => { setTitle(""); setBody(""); setTargetRole("ALL"); setCreateOpen(true); }}>
          <Plus className="mr-1 size-4" /> New Notice
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="size-4" />
            All Notices
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Audience</TableHead>
                <TableHead>Posted By</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="w-20">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {notices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground text-center">
                    No notices posted yet
                  </TableCell>
                </TableRow>
              ) : (
                notices.map((n) => (
                  <TableRow key={n.id}>
                    <TableCell className="font-medium max-w-[200px] truncate">
                      {n.title}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {n.targetRole ?? "ALL"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-xs">
                        {n.postedByRole}
                      </Badge>{" "}
                      <span className="text-muted-foreground text-xs">
                        {n.postedBy.split("@")[0]}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {new Date(n.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive size-8"
                        onClick={() => { setDeleteTarget(n); setDeleteOpen(true); }}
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
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <span className="text-muted-foreground text-sm">
                Page {page} of {totalPages}
              </span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Post New Notice</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="notice-title">Title</Label>
              <Input
                id="notice-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Notice title"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="notice-target">Target Audience</Label>
              <select
                id="notice-target"
                value={targetRole}
                onChange={(e) =>
                  setTargetRole(
                    e.target.value as "ALL" | "STAFF" | "TEACHER" | "STUDENT",
                  )
                }
                className="border-input bg-background mt-1 h-10 w-full rounded-md border px-3 text-sm"
              >
                <option value="ALL">Everyone (All Roles)</option>
                <option value="STUDENT">Students Only</option>
                <option value="TEACHER">Teachers Only</option>
                <option value="STAFF">All Staff (Headteacher &amp; Teachers)</option>
              </select>
            </div>
            <div>
              <Label htmlFor="notice-body">Body</Label>
              <Textarea
                id="notice-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write the notice content..."
                rows={6}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving}>
              {saving ? "Posting..." : "Post Notice"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Notice</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            Are you sure you want to delete &ldquo;{deleteTarget?.title}&rdquo;?
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={saving}>
              {saving ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

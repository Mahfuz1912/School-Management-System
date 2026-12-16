"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Plus, Trash2, Pencil, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

interface Slide {
  id: string;
  imageUrl: string;
  title: string;
  paragraph: string;
  order: number;
  createdAt: string;
}

export default function CarouselPage() {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Slide | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Slide | null>(null);
  const [saving, setSaving] = useState(false);

  const [addFile, setAddFile] = useState<File | null>(null);
  const [addTitle, setAddTitle] = useState("");
  const [addParagraph, setAddParagraph] = useState("");
  const [addOrder, setAddOrder] = useState("0");

  const [editTitle, setEditTitle] = useState("");
  const [editParagraph, setEditParagraph] = useState("");
  const [editOrder, setEditOrder] = useState("0");

  const fetchSlides = async () => {
    try {
      const res = await fetch("/api/admin/carousel");
      if (!res.ok) throw new Error();
      setSlides(await res.json());
    } catch {
      toast.error("Failed to load slides");
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/carousel");
        if (!res.ok || cancelled) throw new Error();
        const data = await res.json();
        if (!cancelled) setSlides(data);
      } catch {
        if (!cancelled) toast.error("Failed to load slides");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  const handleAdd = async () => {
    if (!addFile || !addTitle.trim() || !addParagraph.trim()) {
      toast.error("Image, title, and paragraph are required");
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("file", addFile);
      fd.append("title", addTitle.trim());
      fd.append("paragraph", addParagraph.trim());
      fd.append("order", addOrder);
      const res = await fetch("/api/admin/carousel", { method: "POST", body: fd });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success("Slide added");
      setAddOpen(false);
      setAddFile(null);
      setAddTitle("");
      setAddParagraph("");
      setAddOrder("0");
      fetchSlides();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to add slide");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async () => {
    if (!editTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/carousel/${editTarget.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          paragraph: editParagraph.trim(),
          order: parseInt(editOrder, 10) || 0,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success("Slide updated");
      setEditTarget(null);
      fetchSlides();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to update");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/carousel/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      toast.success("Slide deleted");
      setDeleteTarget(null);
      fetchSlides();
    } catch {
      toast.error("Failed to delete slide");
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
        <h1 className="text-2xl font-bold">Carousel Slides</h1>
        <Button
          size="sm"
          onClick={() => {
            setAddFile(null);
            setAddTitle("");
            setAddParagraph("");
            setAddOrder("0");
            setAddOpen(true);
          }}
        >
          <Plus className="mr-1 size-4" />
          Add Slide
        </Button>
      </div>

      {slides.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-muted-foreground text-sm">
              No slides yet. Add your first carousel slide.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {slides.map((slide) => (
            <Card key={slide.id}>
              <CardContent className="flex items-center gap-4 py-4">
                <GripVertical className="text-muted-foreground size-5 shrink-0" />
                <Image
                  src={slide.imageUrl}
                  alt={slide.title}
                  width={160}
                  height={96}
                  className="h-24 w-40 shrink-0 rounded object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{slide.title}</p>
                  <p className="text-muted-foreground truncate text-sm">
                    {slide.paragraph}
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    Order: {slide.order}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    onClick={() => {
                      setEditTarget(slide);
                      setEditTitle(slide.title);
                      setEditParagraph(slide.paragraph);
                      setEditOrder(slide.order.toString());
                    }}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive size-8"
                    onClick={() => setDeleteTarget(slide)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Carousel Slide</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Image</label>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => setAddFile(e.target.files?.[0] ?? null)}
              />
              {addFile && (
                <Image
                  src={URL.createObjectURL(addFile)}
                  alt="Preview"
                  width={400}
                  height={128}
                  unoptimized
                  className="h-32 w-full rounded object-cover"
                />
              )}
            </div>
            <Input
              placeholder="Title"
              value={addTitle}
              onChange={(e) => setAddTitle(e.target.value)}
            />
            <textarea
              placeholder="Paragraph"
              value={addParagraph}
              onChange={(e) => setAddParagraph(e.target.value)}
              rows={3}
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
            />
            <Input
              type="number"
              placeholder="Order (0 = first)"
              value={addOrder}
              onChange={(e) => setAddOrder(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAdd} disabled={saving}>
              {saving ? "Uploading..." : "Add Slide"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editTarget} onOpenChange={(o) => { if (!o) setEditTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Slide</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <div className="space-y-4">
              <Image
                src={editTarget.imageUrl}
                alt={editTarget.title}
                width={400}
                height={128}
                className="h-32 w-full rounded object-cover"
              />
              <Input
                placeholder="Title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
              />
              <textarea
                placeholder="Paragraph"
                value={editParagraph}
                onChange={(e) => setEditParagraph(e.target.value)}
                rows={3}
                className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
              />
              <Input
                type="number"
                placeholder="Order"
                value={editOrder}
                onChange={(e) => setEditOrder(e.target.value)}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleEdit} disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Slide</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            Are you sure you want to delete &ldquo;{deleteTarget?.title}&rdquo;?
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={saving}>
              {saving ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

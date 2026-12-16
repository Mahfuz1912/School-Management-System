"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { User as UserIcon, Camera, Pencil, X, Check } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

interface ProfileField {
  label: string;
  value: string | null | undefined;
  key?: string;
}

interface ProfileCardProps {
  fullName: string;
  photoUrl?: string | null;
  subtitle?: string | null;
  role: string;
  fields: ProfileField[];
  allowPhotoUpload?: boolean;
  uploadStudentId?: string;
  onPhotoUploaded?: (url: string) => void;
  allowEdit?: boolean;
  editEndpoint?: string;
  onSaved?: (data: Record<string, unknown>) => void;
}

export default function ProfileCard({
  fullName,
  photoUrl,
  subtitle,
  role,
  fields,
  allowPhotoUpload = false,
  uploadStudentId,
  onPhotoUploaded,
  allowEdit = false,
  editEndpoint,
  onSaved,
}: ProfileCardProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [editValues, setEditValues] = useState<Record<string, string>>({});

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (uploadStudentId) fd.append("studentId", uploadStudentId);

      const res = await fetch("/api/upload/photo", {
        method: "POST",
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      const data = await res.json();
      toast.success("Photo updated");
      onPhotoUploaded?.(data.url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const startEditing = () => {
    const values: Record<string, string> = {};
    for (const f of fields) {
      if (f.key) {
        values[f.key] = f.value ?? "";
      }
    }
    setEditValues(values);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setEditValues({});
  };

  const saveEdit = async () => {
    if (!editEndpoint) return;
    setSaving(true);
    try {
      const res = await fetch(editEndpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editValues),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      const data = await res.json();
      toast.success("Profile updated");
      setEditing(false);
      onSaved?.(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">My Dashboard</h1>
          <p className="text-muted-foreground text-sm">{role} Profile</p>
        </div>
        {allowEdit && !editing && (
          <Button variant="outline" size="sm" onClick={startEditing}>
            <Pencil className="mr-1 size-4" />
            Edit Profile
          </Button>
        )}
        {editing && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={cancelEditing}
              disabled={saving}
            >
              <X className="mr-1 size-4" />
              Cancel
            </Button>
            <Button size="sm" onClick={saveEdit} disabled={saving}>
              <Check className="mr-1 size-4" />
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
        <Card className="w-full max-w-xs shrink-0">
          <CardContent className="flex flex-col items-center gap-4 py-6">
            <div className="relative">
              {photoUrl ? (
                <Image
                  src={photoUrl}
                  alt={fullName}
                  width={112}
                  height={112}
                  className="border-border size-28 rounded-full border-2 object-cover"
                />
              ) : (
                <div className="bg-muted flex size-28 items-center justify-center rounded-full">
                  <UserIcon className="text-muted-foreground size-12" />
                </div>
              )}
              {allowPhotoUpload && (
                <>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                    className="bg-primary text-primary-foreground absolute -right-1 -bottom-1 flex size-8 items-center justify-center rounded-full shadow-sm transition-colors hover:opacity-90 disabled:opacity-50"
                    title="Change photo"
                  >
                    <Camera className="size-4" />
                  </button>
                </>
              )}
            </div>
            <div className="text-center">
              <p className="text-lg font-semibold">
                {editing ? editValues.fullName || fullName : fullName}
              </p>
              {subtitle && (
                <p className="text-muted-foreground text-sm">{subtitle}</p>
              )}
              {uploading && (
                <p className="text-muted-foreground mt-1 text-xs">
                  Uploading...
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="w-full flex-1">
          <CardContent className="space-y-4 py-6">
            <h2 className="border-b pb-2 text-base font-semibold">
              Personal Information
            </h2>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
              {fields.map((f) => (
                <div key={f.label}>
                  <dt className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                    {f.label}
                  </dt>
                  <dd className="mt-0.5 text-sm">
                    {editing && f.key ? (
                      f.key === "dateOfBirth" ? (
                        <Input
                          type="date"
                          value={editValues[f.key] ?? ""}
                          onChange={(e) =>
                            setEditValues((prev) => ({
                              ...prev,
                              [f.key!]: e.target.value,
                            }))
                          }
                          className="h-8"
                        />
                      ) : (
                        <Input
                          value={editValues[f.key] ?? ""}
                          onChange={(e) =>
                            setEditValues((prev) => ({
                              ...prev,
                              [f.key!]: e.target.value,
                            }))
                          }
                          className="h-8"
                        />
                      )
                    ) : (
                      f.value || "\u2014"
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

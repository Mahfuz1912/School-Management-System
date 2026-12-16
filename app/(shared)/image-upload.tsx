"use client";

import { useRef } from "react";
import Image from "next/image";
import { User as UserIcon, Camera } from "lucide-react";
import { toast } from "sonner";

interface ImageUploadProps {
  photoUrl?: string | null;
  studentId?: string;
  onUploaded?: (url: string) => void;
  size?: "sm" | "lg";
}

export default function ImageUpload({
  photoUrl,
  studentId,
  onUploaded,
  size = "lg",
}: ImageUploadProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !studentId) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Only image files are allowed");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must be under 5 MB");
      return;
    }

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("studentId", studentId);
      const res = await fetch("/api/upload/photo", { method: "POST", body: fd });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      const data = await res.json();
      toast.success("Photo uploaded");
      onUploaded?.(data.url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const dim = size === "lg" ? "size-20" : "size-14";
  const iconDim = size === "lg" ? "size-8" : "size-5";
  const btnDim = size === "lg" ? "size-7" : "size-5";

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative">
        {photoUrl ? (
          <Image
            src={photoUrl}
            alt="Student"
            width={80}
            height={80}
            className={`border-border ${dim} rounded-full border-2 object-cover`}
          />
        ) : (
          <div className={`bg-muted ${dim} flex items-center justify-center rounded-full`}>
            <UserIcon className={`text-muted-foreground ${iconDim}`} />
          </div>
        )}
        {studentId && (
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
              onClick={() => fileRef.current?.click()}
              className="bg-primary text-primary-foreground absolute -right-1 -bottom-1 flex items-center justify-center rounded-full shadow-sm transition-colors hover:opacity-90"
              title="Upload photo"
            >
              <Camera className={btnDim} />
            </button>
          </>
        )}
      </div>
      <p className="text-muted-foreground text-xs">
        {studentId ? "Click camera to upload" : "Save student first, then upload photo"}
      </p>
    </div>
  );
}

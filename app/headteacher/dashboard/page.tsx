"use client";

import { useState, useEffect } from "react";
import ProfileCard from "@/app/(shared)/profile-card";

interface Profile {
  fullName: string;
  email: string | null;
  phone: string | null;
  photoUrl: string | null;
  dateOfBirth: string | null;
  address: string | null;
  role: string;
  createdAt: string;
}

export default function HeadteacherDashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/headteacher/me")
      .then((r) => r.json())
      .then((data) => setProfile(data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground text-sm">Loading...</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <p className="text-muted-foreground py-20 text-center text-sm">
        Failed to load profile.
      </p>
    );
  }

  return (
    <ProfileCard
      fullName={profile.fullName}
      photoUrl={profile.photoUrl}
      subtitle={profile.email}
      role="Headteacher"
      allowPhotoUpload
      allowEdit
      editEndpoint="/api/headteacher/me"
      onPhotoUploaded={(url) =>
        setProfile((prev) => (prev ? { ...prev, photoUrl: url } : prev))
      }
      onSaved={(data) =>
        setProfile((prev) => (prev ? { ...prev, ...data } : prev))
      }
      fields={[
        { label: "Full Name", value: profile.fullName, key: "fullName" },
        { label: "Email", value: profile.email },
        { label: "Phone", value: profile.phone, key: "phone" },
        { label: "Address", value: profile.address, key: "address" },
        {
          label: "Date of Birth",
          value: profile.dateOfBirth
            ? new Date(profile.dateOfBirth).toLocaleDateString()
            : null,
          key: "dateOfBirth",
        },
        {
          label: "Member Since",
          value: new Date(profile.createdAt).toLocaleDateString(),
        },
      ]}
    />
  );
}

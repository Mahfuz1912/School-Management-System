"use client";

import { useState, useEffect } from "react";
import ProfileCard from "@/app/(shared)/profile-card";

interface Profile {
  fullName: string;
  studentIdNumber: string;
  className: string;
  sectionName: string;
  admissionYear: number;
  guardianPhoneNumber: string;
  fatherName: string | null;
  motherName: string | null;
  dateOfBirth: string | null;
  bloodGroup: string | null;
  gender: string | null;
  phone: string | null;
  address: string | null;
  photoUrl: string | null;
  createdAt: string;
}

export default function StudentDashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/student/me")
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
      subtitle={profile.studentIdNumber}
      role="Student"
      allowPhotoUpload
      onPhotoUploaded={(url) =>
        setProfile((prev) => (prev ? { ...prev, photoUrl: url } : prev))
      }
      fields={[
        { label: "Full Name", value: profile.fullName },
        { label: "Student ID", value: profile.studentIdNumber },
        { label: "Class", value: profile.className },
        { label: "Section", value: profile.sectionName },
        { label: "Gender", value: profile.gender },
        {
          label: "Date of Birth",
          value: profile.dateOfBirth
            ? new Date(profile.dateOfBirth).toLocaleDateString()
            : null,
        },
        { label: "Blood Group", value: profile.bloodGroup },
        { label: "Father's Name", value: profile.fatherName },
        { label: "Mother's Name", value: profile.motherName },
        { label: "Guardian Phone", value: profile.guardianPhoneNumber },
        { label: "Student Phone", value: profile.phone },
        { label: "Address", value: profile.address },
        {
          label: "Admission Year",
          value: profile.admissionYear.toString(),
        },
        {
          label: "Enrolled On",
          value: new Date(profile.createdAt).toLocaleDateString(),
        },
      ]}
    />
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { toast } from "sonner";
import {
  Building2,
  Camera,
  Phone,
  Mail,
  Globe,
  GraduationCap,
  BookOpen,
  MapPin,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

interface SchoolData {
  id: string;
  slug: string;
  name: string;
  eiin: string;
  address: string;
  logoUrl: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  principalName: string | null;
  motto: string | null;
  establishedYear: number | null;
  status: string;
  planTier: string;
  maxStudents: number;
  maxTeachers: number;
}

export default function SchoolSetupPage() {
  const [school, setSchool] = useState<SchoolData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const logoRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [eiin, setEiin] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [principalName, setPrincipalName] = useState("");
  const [motto, setMotto] = useState("");
  const [establishedYear, setEstablishedYear] = useState("");

  useEffect(() => {
    fetch("/api/admin/school")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.id) {
          setSchool(data as SchoolData);
          setName(data.name ?? "");
          setEiin(data.eiin ?? "");
          setAddress(data.address ?? "");
          setPhone(data.phone ?? "");
          setEmail(data.email ?? "");
          setWebsite(data.website ?? "");
          setPrincipalName(data.principalName ?? "");
          setMotto(data.motto ?? "");
          setEstablishedYear(data.establishedYear?.toString() ?? "");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Only image files are allowed");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must be under 5 MB");
      return;
    }
    setLogoUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/school/logo", {
        method: "POST",
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      const data = await res.json();
      setSchool((prev) => (prev ? { ...prev, logoUrl: data.url } : prev));
      toast.success("Logo updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setLogoUploading(false);
      if (logoRef.current) logoRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const method = school ? "PUT" : "POST";
      const res = await fetch("/api/admin/school", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          eiin: eiin || undefined,
          address,
          phone: phone || undefined,
          email: email || undefined,
          website: website || undefined,
          principalName: principalName || undefined,
          motto: motto || undefined,
          establishedYear: establishedYear
            ? parseInt(establishedYear, 10)
            : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to save school details.");
        return;
      }
      setSchool(data as SchoolData);
      toast.success("School details saved successfully.");
    } catch {
      toast.error("Something went wrong.");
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
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Logo Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="size-5" />
            School Identity
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <div className="relative shrink-0">
              {school?.logoUrl ? (
                <Image
                  src={school.logoUrl}
                  alt={school.name}
                  width={112}
                  height={112}
                  className="border-border size-28 rounded-xl border-2 object-cover"
                />
              ) : (
                <div className="bg-muted flex size-28 items-center justify-center rounded-xl">
                  <GraduationCap className="text-muted-foreground size-10" />
                </div>
              )}
              <input
                ref={logoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleLogoUpload}
              />
              <button
                type="button"
                disabled={logoUploading}
                onClick={() => logoRef.current?.click()}
                className="bg-primary text-primary-foreground absolute -right-2 -bottom-2 flex size-8 items-center justify-center rounded-full shadow-sm transition-colors hover:opacity-90 disabled:opacity-50"
                title="Upload logo"
              >
                <Camera className="size-4" />
              </button>
            </div>
            <div className="flex-1 text-center sm:text-left">
              <p className="text-lg font-semibold">
                {school?.name || "School Name"}
              </p>
              {school?.motto && (
                <p className="text-muted-foreground mt-1 italic text-sm">
                  &ldquo;{school.motto}&rdquo;
                </p>
              )}
              {logoUploading && (
                <p className="text-muted-foreground mt-2 text-xs">
                  Uploading logo...
                </p>
              )}
              <p className="text-muted-foreground mt-2 text-xs">
                Click the camera icon to upload or change school logo
              </p>
              {school?.slug && (
                <div className="bg-muted/50 mt-3 flex flex-wrap items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs sm:justify-start">
                  <span>
                    Public Portal:{" "}
                    <a
                      href={`/${school.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary font-mono font-medium underline"
                    >
                      /{school.slug}
                    </a>
                  </span>
                  <span>·</span>
                  <span>
                    Plan: <strong>{school.planTier}</strong> ({school.status})
                  </span>
                  <span>·</span>
                  <span>
                    Limits: {school.maxStudents} students / {school.maxTeachers}{" "}
                    staff
                  </span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Details Form */}
      <Card>
        <CardHeader>
          <CardTitle>School Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Basic Info */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-medium">
                <BookOpen className="size-4" />
                Basic Information
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="name" className="text-sm font-medium">
                    School Name *
                  </label>
                  <Input
                    id="name"
                    placeholder="e.g. Dhaka Public School"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="eiin" className="text-sm font-medium">
                    EIIN
                  </label>
                  <Input
                    id="eiin"
                    placeholder="e.g. 123456"
                    value={eiin}
                    onChange={(e) => setEiin(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="establishedYear"
                    className="text-sm font-medium"
                  >
                    Established Year
                  </label>
                  <Input
                    id="establishedYear"
                    type="number"
                    placeholder="e.g. 1990"
                    value={establishedYear}
                    onChange={(e) => setEstablishedYear(e.target.value)}
                    min="1800"
                    max="2099"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="principalName" className="text-sm font-medium">
                    Principal / Headmaster
                  </label>
                  <Input
                    id="principalName"
                    placeholder="e.g. Dr. A. B. Smith"
                    value={principalName}
                    onChange={(e) => setPrincipalName(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label htmlFor="motto" className="text-sm font-medium">
                  School Motto
                </label>
                <Input
                  id="motto"
                  placeholder="e.g. Knowledge is Power"
                  value={motto}
                  onChange={(e) => setMotto(e.target.value)}
                />
              </div>
            </div>

            <Separator />

            {/* Contact Info */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Phone className="size-4" />
                Contact Information
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="phone" className="text-sm font-medium">
                    Phone
                  </label>
                  <div className="relative">
                    <Phone className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                    <Input
                      id="phone"
                      placeholder="e.g. +880 1234-567890"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="e.g. info@school.edu"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <label htmlFor="website" className="text-sm font-medium">
                  Website
                </label>
                <div className="relative">
                  <Globe className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                  <Input
                    id="website"
                    placeholder="e.g. https://www.school.edu"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label htmlFor="address" className="text-sm font-medium">
                  Address *
                </label>
                <div className="relative">
                  <MapPin className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                  <Input
                    id="address"
                    placeholder="e.g. 123 Main Road, Dhaka 1205"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>
            </div>

            <Button type="submit" disabled={saving} className="w-full">
              <Save className="mr-2 size-4" />
              {saving ? "Saving..." : school ? "Update School" : "Save School"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

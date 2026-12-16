"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Pencil, Upload, Download } from "lucide-react";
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
import ImageUpload from "@/app/(shared)/image-upload";

interface ClassOption {
  id: string;
  name: string;
}

interface SectionOption {
  id: string;
  name: string;
  classId: string;
}

interface StudentItem {
  id: string;
  studentIdNumber: string;
  fullName: string;
  classId: string;
  sectionId: string;
  guardianPhoneNumber: string;
  admissionYear: number;
  class: ClassOption;
  section: SectionOption;
  fatherName?: string | null;
  motherName?: string | null;
  dateOfBirth?: string | null;
  bloodGroup?: string | null;
  gender?: string | null;
  phone?: string | null;
  address?: string | null;
  photoUrl?: string | null;
  classRoll?: number | null;
}

interface PaginatedResponse {
  data: StudentItem[];
  total: number;
  page: number;
  totalPages: number;
}

export default function StudentsPage() {
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [search, setSearch] = useState("");
  const [filterClassId, setFilterClassId] = useState("");
  const [loading, setLoading] = useState(true);

  const [enrollDialogOpen, setEnrollDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StudentItem | null>(null);
  const [editTarget, setEditTarget] = useState<StudentItem | null>(null);
  const [createdPassword, setCreatedPassword] = useState("");
  const [enrolledStudentId, setEnrolledStudentId] = useState<string | null>(null);

  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [enrollFullName, setEnrollFullName] = useState("");
  const [enrollClassId, setEnrollClassId] = useState("");
  const [enrollSectionId, setEnrollSectionId] = useState("");
  const [enrollPhone, setEnrollPhone] = useState("");
  const [enrollYear, setEnrollYear] = useState(
    new Date().getFullYear().toString(),
  );
  const [enrollFatherName, setEnrollFatherName] = useState("");
  const [enrollMotherName, setEnrollMotherName] = useState("");
  const [enrollDob, setEnrollDob] = useState("");
  const [enrollBloodGroup, setEnrollBloodGroup] = useState("");
  const [enrollGender, setEnrollGender] = useState("");
  const [enrollAddress, setEnrollAddress] = useState("");
  const [enrollClassRoll, setEnrollClassRoll] = useState("");
  const [saving, setSaving] = useState(false);

  const [editFullName, setEditFullName] = useState("");
  const [editClassId, setEditClassId] = useState("");
  const [editSectionId, setEditSectionId] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editFatherName, setEditFatherName] = useState("");
  const [editMotherName, setEditMotherName] = useState("");
  const [editDob, setEditDob] = useState("");
  const [editBloodGroup, setEditBloodGroup] = useState("");
  const [editGender, setEditGender] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editClassRoll, setEditClassRoll] = useState("");

  // CSV Import state
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importRows, setImportRows] = useState<
    {
      fullName: string;
      className: string;
      sectionName: string;
      guardianPhoneNumber: string;
      admissionYear?: number;
      classRoll?: number;
      fatherName?: string;
      motherName?: string;
      gender?: string;
      address?: string;
    }[]
  >([]);
  const [importResult, setImportResult] = useState<{
    createdCount: number;
    created: {
      studentIdNumber: string;
      fullName: string;
      className: string;
      sectionName: string;
      initialPassword: string;
    }[];
    errors: { row: number; fullName: string; error: string }[];
  } | null>(null);

  const fetchStudents = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
      });
      if (search) params.set("search", search);
      if (filterClassId) params.set("classId", filterClassId);
      const res = await fetch(`/api/admin/students?${params}`);
      if (!res.ok) throw new Error();
      const data: PaginatedResponse = await res.json();
      setStudents(data.data);
      setTotalPages(data.totalPages);
    } catch {
      toast.error("Failed to load students");
    }
  }, [page, search, filterClassId]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const [classesRes, sectionsRes] = await Promise.all([
        fetch("/api/admin/classes?limit=100"),
        fetch("/api/admin/sections?limit=100"),
      ]);
      if (!cancelled) {
        const classesData = await classesRes.json();
        const sectionsData = await sectionsRes.json();
        setClasses(classesData.data as ClassOption[]);
        setSections(sectionsData.data as SectionOption[]);
      }
      if (!cancelled) setLoading(false);
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
      });
      if (search) params.set("search", search);
      if (filterClassId) params.set("classId", filterClassId);
      const res = await fetch(`/api/admin/students?${params}`);
      if (!res.ok || cancelled) return;
      const data: PaginatedResponse = await res.json();
      setStudents(data.data);
      setTotalPages(data.totalPages);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [page, search, filterClassId]);

  const filteredSections = sections.filter(
    (s) => !enrollClassId || s.classId === enrollClassId,
  );

  const editSections = sections.filter(
    (s) => !editClassId || s.classId === editClassId,
  );

  const openEditDialog = (student: StudentItem) => {
    setEditTarget(student);
    setEditFullName(student.fullName);
    setEditClassId(student.classId);
    setEditSectionId(student.sectionId);
    setEditPhone(student.guardianPhoneNumber);
    setEditFatherName(student.fatherName ?? "");
    setEditMotherName(student.motherName ?? "");
    setEditDob(
      student.dateOfBirth
        ? new Date(student.dateOfBirth).toISOString().slice(0, 10)
        : "",
    );
    setEditBloodGroup(student.bloodGroup ?? "");
    setEditGender(student.gender ?? "");
    setEditAddress(student.address ?? "");
    setEditClassRoll(student.classRoll?.toString() ?? "");
  };

  const handleEdit = async () => {
    if (!editTarget) return;
    if (
      !editFullName.trim() ||
      !editClassId ||
      !editSectionId ||
      !editPhone.trim()
    ) {
      toast.error("Name, class, section and phone are required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/students/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: editFullName.trim(),
          classId: editClassId,
          sectionId: editSectionId,
          guardianPhoneNumber: editPhone.trim(),
          fatherName: editFatherName.trim() || undefined,
          motherName: editMotherName.trim() || undefined,
          dateOfBirth: editDob || undefined,
          bloodGroup: editBloodGroup || undefined,
          gender: editGender || undefined,
          address: editAddress.trim() || undefined,
          classRoll: editClassRoll ? parseInt(editClassRoll, 10) : null,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast.success("Student updated");
      setEditTarget(null);
      fetchStudents();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to update student");
    } finally {
      setSaving(false);
    }
  };

  const handleEnroll = async () => {
    if (
      !enrollFullName.trim() ||
      !enrollClassId ||
      !enrollSectionId ||
      !enrollPhone.trim()
    ) {
      toast.error("All fields are required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: enrollFullName.trim(),
          classId: enrollClassId,
          sectionId: enrollSectionId,
          guardianPhoneNumber: enrollPhone.trim(),
          admissionYear: parseInt(enrollYear, 10),
          fatherName: enrollFatherName.trim() || undefined,
          motherName: enrollMotherName.trim() || undefined,
          dateOfBirth: enrollDob || undefined,
          bloodGroup: enrollBloodGroup || undefined,
          gender: enrollGender || undefined,
          address: enrollAddress.trim() || undefined,
          classRoll: enrollClassRoll ? parseInt(enrollClassRoll, 10) : undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      const created = await res.json();
      setCreatedPassword(created.initialPassword);
      setEnrolledStudentId(created.id);
      setPasswordDialogOpen(true);
      setEnrollDialogOpen(false);
      setEnrollFullName("");
      setEnrollClassId("");
      setEnrollSectionId("");
      setEnrollPhone("");
      setEnrollYear(new Date().getFullYear().toString());
      setEnrollFatherName("");
      setEnrollMotherName("");
      setEnrollDob("");
      setEnrollBloodGroup("");
      setEnrollGender("");
      setEnrollAddress("");
      fetchStudents();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to enroll student");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/students/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      toast.success("Student removed");
      setDeleteDialogOpen(false);
      setDeleteTarget(null);
      fetchStudents();
    } catch {
      toast.error("Failed to delete student");
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    if (students.length === 0) {
      toast.error("No students to export");
      return;
    }
    const headers = [
      "Student ID",
      "Full Name",
      "Class",
      "Section",
      "Roll",
      "Guardian Phone",
      "Admission Year",
      "Father Name",
      "Mother Name",
      "Gender",
      "Address",
    ];
    const escapeCell = (v: string | number | null | undefined) =>
      `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = students.map((s) =>
      [
        s.studentIdNumber,
        s.fullName,
        s.class.name,
        s.section.name,
        s.classRoll ?? "",
        s.guardianPhoneNumber,
        s.admissionYear,
        s.fatherName ?? "",
        s.motherName ?? "",
        s.gender ?? "",
        s.address ?? "",
      ]
        .map(escapeCell)
        .join(","),
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "students.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSampleCsv = () => {
    const sample = [
      "fullName,className,sectionName,guardianPhoneNumber,admissionYear,classRoll,fatherName,motherName,gender,address",
      "Rahim Uddin,Class 6,Section A,01711223344,2026,1,Karim Uddin,Salma Begum,Male,Dhaka",
    ].join("\n");
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "students-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const parseCsvFile = async (file: File) => {
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      toast.error("CSV must contain a header row and at least one student row");
      return;
    }

    const splitCsvLine = (line: string) => {
      const cells: string[] = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === "," && !inQuotes) {
          cells.push(current.trim());
          current = "";
        } else {
          current += ch;
        }
      }
      cells.push(current.trim());
      return cells;
    };

    const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
    const idx = (name: string) => headers.indexOf(name.toLowerCase());

    const parsed = lines.slice(1).map((line) => {
      const c = splitCsvLine(line);
      const yearRaw = idx("admissionYear") >= 0 ? c[idx("admissionYear")] : "";
      const rollRaw = idx("classRoll") >= 0 ? c[idx("classRoll")] : "";
      return {
        fullName: c[idx("fullName")] ?? "",
        className: c[idx("className")] ?? "",
        sectionName: c[idx("sectionName")] ?? "",
        guardianPhoneNumber: c[idx("guardianPhoneNumber")] ?? "",
        admissionYear: yearRaw ? parseInt(yearRaw, 10) : undefined,
        classRoll: rollRaw ? parseInt(rollRaw, 10) : undefined,
        fatherName: idx("fatherName") >= 0 ? c[idx("fatherName")] : undefined,
        motherName: idx("motherName") >= 0 ? c[idx("motherName")] : undefined,
        gender: idx("gender") >= 0 ? c[idx("gender")] : undefined,
        address: idx("address") >= 0 ? c[idx("address")] : undefined,
      };
    });

    setImportRows(parsed);
    setImportResult(null);
  };

  const handleBulkImport = async () => {
    if (importRows.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch("/api/admin/students/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: importRows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      setImportResult(data);
      toast.success(`Imported ${data.createdCount} student(s)`);
      fetchStudents();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to import");
    } finally {
      setImporting(false);
    }
  };

  const downloadImportCredentials = () => {
    if (!importResult?.created.length) return;
    const csv = [
      "Student ID,Full Name,Class,Section,Initial Password",
      ...importResult.created.map(
        (s) =>
          `${s.studentIdNumber},"${s.fullName.replace(/"/g, '""')}",${s.className},${s.sectionName},${s.initialPassword}`,
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "imported-student-credentials.csv";
    a.click();
    URL.revokeObjectURL(url);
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
        <h1 className="text-2xl font-bold">Students</h1>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search by name or ID..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="max-w-sm"
        />
        <select
          value={filterClassId}
          onChange={(e) => {
            setFilterClassId(e.target.value);
            setPage(1);
          }}
          className="border-input bg-background rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All Classes</option>
          {classes.map((cls) => (
            <option key={cls.id} value={cls.id}>
              {cls.name}
            </option>
          ))}
        </select>
      </div>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Enrolled Students</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              <Download className="mr-1 size-4" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setImportRows([]);
                setImportResult(null);
                setImportDialogOpen(true);
              }}
            >
              <Upload className="mr-1 size-4" />
              Import CSV
            </Button>
            <Button
              size="sm"
              onClick={() => {
              setEnrollFullName("");
              setEnrollClassId("");
              setEnrollSectionId("");
              setEnrollPhone("");
              setEnrollYear(new Date().getFullYear().toString());
              setEnrollFatherName("");
              setEnrollMotherName("");
              setEnrollDob("");
              setEnrollBloodGroup("");
              setEnrollGender("");
              setEnrollGender("");
              setEnrollAddress("");
              setEnrollClassRoll("");
              setEnrollDialogOpen(true);
            }}
          >
            <Plus className="mr-1 size-4" />
            Enroll Student
          </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Section</TableHead>
                <TableHead>Roll</TableHead>
                <TableHead>Guardian Phone</TableHead>
                <TableHead className="w-20">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-muted-foreground text-center"
                  >
                    No students found
                  </TableCell>
                </TableRow>
              ) : (
                students.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell>
                      <Badge variant="outline">{student.studentIdNumber}</Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {student.fullName}
                    </TableCell>
                    <TableCell>{student.class.name}</TableCell>
                    <TableCell>{student.section.name}</TableCell>
                    <TableCell>{student.classRoll ?? "-"}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {student.guardianPhoneNumber}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => openEditDialog(student)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive size-8"
                          onClick={() => {
                            setDeleteTarget(student);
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

      {/* Enroll Dialog */}
      <Dialog open={enrollDialogOpen} onOpenChange={setEnrollDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enroll New Student</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Full Name"
              value={enrollFullName}
              onChange={(e) => setEnrollFullName(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={enrollGender}
                onChange={(e) => setEnrollGender(e.target.value)}
                className="border-input bg-background rounded-md border px-3 py-2 text-sm"
              >
                <option value="">Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
              <Input
                type="date"
                placeholder="Date of Birth"
                value={enrollDob}
                onChange={(e) => setEnrollDob(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={enrollBloodGroup}
                onChange={(e) => setEnrollBloodGroup(e.target.value)}
                className="border-input bg-background rounded-md border px-3 py-2 text-sm"
              >
                <option value="">Blood Group</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </select>
              <Input
                placeholder="Father&apos;s Name"
                value={enrollFatherName}
                onChange={(e) => setEnrollFatherName(e.target.value)}
              />
            </div>
            <Input
              placeholder="Mother&apos;s Name"
              value={enrollMotherName}
              onChange={(e) => setEnrollMotherName(e.target.value)}
            />
            <Input
              placeholder="Address"
              value={enrollAddress}
              onChange={(e) => setEnrollAddress(e.target.value)}
            />
            <select
              value={enrollClassId}
              onChange={(e) => {
                setEnrollClassId(e.target.value);
                setEnrollSectionId("");
              }}
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Select Class</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
            <select
              value={enrollSectionId}
              onChange={(e) => setEnrollSectionId(e.target.value)}
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
              disabled={!enrollClassId}
            >
              <option value="">Select Section</option>
              {filteredSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name}
                </option>
              ))}
            </select>
            <Input
              placeholder="Guardian Phone Number"
              value={enrollPhone}
              onChange={(e) => setEnrollPhone(e.target.value)}
            />
            <Input
              type="number"
              placeholder="Admission Year"
              value={enrollYear}
              onChange={(e) => setEnrollYear(e.target.value)}
            />
            <Input
              type="number"
              placeholder="Class Roll"
              value={enrollClassRoll}
              onChange={(e) => setEnrollClassRoll(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEnrollDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleEnroll} disabled={saving}>
              {saving ? "Enrolling..." : "Enroll"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Initial Password Dialog */}
      <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Student Enrolled Successfully</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex justify-center">
              <ImageUpload
                studentId={enrolledStudentId ?? undefined}
                onUploaded={() => fetchStudents()}
              />
            </div>
            <div className="space-y-2">
              <p className="text-muted-foreground text-sm">
                The initial password is:
              </p>
              <div className="flex items-center gap-2">
                <code className="bg-muted flex-1 rounded px-3 py-2 text-sm">
                  {createdPassword}
                </code>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard.writeText(createdPassword);
                    toast.success("Copied to clipboard");
                  }}
                >
                  Copy
                </Button>
              </div>
              <p className="text-muted-foreground text-xs">
                The student must change this password on first login.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => { setPasswordDialogOpen(false); setEnrolledStudentId(null); }}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Student</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            Are you sure you want to remove &ldquo;{deleteTarget?.fullName}
            &rdquo;? This can be restored later.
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

      {/* Edit Student Dialog */}
      <Dialog
        open={!!editTarget}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
      >
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Edit Student — {editTarget?.studentIdNumber}
            </DialogTitle>
          </DialogHeader>
          {editTarget && (
            <div className="space-y-4">
              <div className="flex justify-center">
                <ImageUpload
                  studentId={editTarget.id}
                  photoUrl={editTarget.photoUrl}
                  onUploaded={(url) => {
                    setEditTarget((prev) =>
                      prev ? { ...prev, photoUrl: url } : prev,
                    );
                    fetchStudents();
                  }}
                />
              </div>
              <Input
                placeholder="Full Name"
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={editGender}
                  onChange={(e) => setEditGender(e.target.value)}
                  className="border-input bg-background rounded-md border px-3 py-2 text-sm"
                >
                  <option value="">Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                <Input
                  type="date"
                  placeholder="Date of Birth"
                  value={editDob}
                  onChange={(e) => setEditDob(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={editBloodGroup}
                  onChange={(e) => setEditBloodGroup(e.target.value)}
                  className="border-input bg-background rounded-md border px-3 py-2 text-sm"
                >
                  <option value="">Blood Group</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </select>
                <Input
                  placeholder="Father&apos;s Name"
                  value={editFatherName}
                  onChange={(e) => setEditFatherName(e.target.value)}
                />
              </div>
              <Input
                placeholder="Mother&apos;s Name"
                value={editMotherName}
                onChange={(e) => setEditMotherName(e.target.value)}
              />
              <Input
                placeholder="Address"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
              />
              <select
                value={editClassId}
                onChange={(e) => {
                  setEditClassId(e.target.value);
                  setEditSectionId("");
                }}
                className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="">Select Class</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
              <select
                value={editSectionId}
                onChange={(e) => setEditSectionId(e.target.value)}
                className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
                disabled={!editClassId}
              >
                <option value="">Select Section</option>
                {editSections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name}
                  </option>
                ))}
              </select>
              <Input
                placeholder="Guardian Phone Number"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
              />
              <Input
                type="number"
                placeholder="Class Roll"
                value={editClassRoll}
                onChange={(e) => setEditClassRoll(e.target.value)}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleEdit} disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk CSV Import Dialog */}
      <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Bulk Import Students (CSV)</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-md border p-3 text-xs">
              <span className="text-muted-foreground">
                Required columns: fullName, className, sectionName,
                guardianPhoneNumber
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadSampleCsv}
              >
                Template
              </Button>
            </div>
            <Input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void parseCsvFile(file);
              }}
            />
            {importRows.length > 0 && !importResult && (
              <p className="text-sm font-medium">
                Ready to import {importRows.length} student row(s).
              </p>
            )}
            {importResult && (
              <div className="space-y-2 rounded-md border p-3 text-sm">
                <p className="font-medium text-emerald-600">
                  Created {importResult.createdCount} student(s).
                </p>
                {importResult.created.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={downloadImportCredentials}
                  >
                    <Download className="mr-1 size-3.5" />
                    Download Student IDs &amp; Passwords
                  </Button>
                )}
                {importResult.errors.length > 0 && (
                  <div className="max-h-32 overflow-y-auto text-xs text-red-600">
                    {importResult.errors.map((err) => (
                      <p key={err.row}>
                        Row {err.row} ({err.fullName}): {err.error}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setImportDialogOpen(false)}
            >
              Close
            </Button>
            {!importResult && (
              <Button
                onClick={handleBulkImport}
                disabled={importing || importRows.length === 0}
              >
                {importing ? "Importing..." : "Start Import"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

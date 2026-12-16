"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

interface TeacherAssignment {
  subject: { name: string };
  class: { name: string };
  section: { name: string };
}

interface TeacherItem {
  id: string;
  fullName: string | null;
  phone: string | null;
  googleEmail: string | null;
  role: "TEACHER" | "HEADTEACHER";
  createdAt: string;
  classesTaught: TeacherAssignment[];
}

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterRole, setFilterRole] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchTeachers = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (filterRole) params.set("role", filterRole);
      const res = await fetch(`/api/headteacher/teachers?${params}`);
      if (!res.ok) throw new Error();
      const data: TeacherItem[] = await res.json();
      setTeachers(data);
    } catch {
      toast.error("Failed to load teachers");
    }
  }, [debouncedSearch, filterRole]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      await fetchTeachers();
      if (!cancelled) setLoading(false);
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [fetchTeachers]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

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
        <h1 className="text-2xl font-bold">Teacher Directory</h1>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            placeholder="Search by name, email, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          value={filterRole}
          onChange={(e) => setFilterRole(e.target.value)}
          className="border-input bg-background rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All Roles</option>
          <option value="TEACHER">Teacher</option>
          <option value="HEADTEACHER">Headteacher</option>
        </select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Teachers</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email / Phone</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Assigned Subjects</TableHead>
                <TableHead>Classes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {teachers.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="text-muted-foreground text-center"
                  >
                    No teachers found
                  </TableCell>
                </TableRow>
              ) : (
                teachers.map((teacher) => {
                  const uniqueSubjects = [
                    ...new Set(
                      teacher.classesTaught.map((a) => a.subject.name),
                    ),
                  ];
                  const uniqueClasses = [
                    ...new Set(
                      teacher.classesTaught.map(
                        (a) => `${a.class.name} - ${a.section.name}`,
                      ),
                    ),
                  ];
                  return (
                    <TableRow key={teacher.id}>
                      <TableCell className="font-medium">
                        {teacher.fullName || teacher.googleEmail || "—"}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-0.5 text-xs">
                          <p>{teacher.googleEmail ?? "—"}</p>
                          {teacher.phone && (
                            <p className="text-muted-foreground">
                              {teacher.phone}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            teacher.role === "HEADTEACHER"
                              ? "default"
                              : "secondary"
                          }
                        >
                          {teacher.role === "HEADTEACHER"
                            ? "Headteacher"
                            : "Teacher"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {uniqueSubjects.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {uniqueSubjects.map((subject) => (
                              <Badge key={subject} variant="outline">
                                {subject}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>
                        {uniqueClasses.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {uniqueClasses.map((cls) => (
                              <Badge key={cls} variant="outline">
                                {cls}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Bell } from "lucide-react";

interface Notice {
  id: string;
  title: string;
  body: string;
  targetRole: string;
  postedBy: string;
  postedByRole: string;
  createdAt: string;
}

function getRoleBadge(role: string): string {
  switch (role) {
    case "ADMIN":
      return "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200";
    case "HEADTEACHER":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export default function ParentNoticesPage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/parent/notices")
      .then((res) => res.json())
      .then((d) => {
        if (cancelled) return;
        if (Array.isArray(d)) setNotices(d);
        else setError(d.error || "Failed to load notices");
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load notices");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="text-muted-foreground flex items-center justify-center py-20 text-sm">
        Loading notices...
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-destructive py-20 text-center text-sm">{error}</div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Bell className="size-5" />
        <h1 className="text-2xl font-bold">School Notices</h1>
      </div>

      {notices.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground text-sm">No notices yet.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {notices.map((notice) => (
            <Card key={notice.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-3">
                  <CardTitle className="text-base">{notice.title}</CardTitle>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge
                      variant="secondary"
                      className={`text-xs ${getRoleBadge(notice.postedByRole)}`}
                    >
                      {notice.postedByRole}
                    </Badge>
                    <span className="text-muted-foreground text-xs whitespace-nowrap">
                      {new Date(notice.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm whitespace-pre-wrap">{notice.body}</p>
                <p className="text-muted-foreground text-xs">
                  Posted by {notice.postedBy}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

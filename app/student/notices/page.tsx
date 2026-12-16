"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Bell } from "lucide-react";

interface Notice {
  id: string;
  title: string;
  body: string;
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

export default function StudentNoticesPage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/student/notices")
      .then((res) => res.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setNotices(d);
        setLoading(false);
      })
      .catch(() => {
        setError("Failed to load notices");
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
        Loading notices...
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-destructive text-center py-20 text-sm">{error}</div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Bell className="size-5" />
        <h1 className="text-2xl font-bold">Notices</h1>
      </div>

      {notices.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No notices at this time.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {notices.map((notice) => (
            <Card key={notice.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-3">
                  <CardTitle className="text-base">{notice.title}</CardTitle>
                  <div className="flex items-center gap-2 shrink-0">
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

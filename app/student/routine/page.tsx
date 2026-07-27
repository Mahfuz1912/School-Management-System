"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CalendarDays } from "lucide-react";

interface Period {
  id: string;
  startTime: string;
  endTime: string;
  subject: string;
  teacher: string;
}

interface DaySchedule {
  day: string;
  dayOfWeek: number;
  periods: Period[];
}

function formatTime(time: string): string {
  // time comes as "HH:MM:SS" or "HH:MM"
  const [h, m] = time.split(":");
  const hour = parseInt(h ?? "0", 10);
  const ampm = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 || 12;
  return `${hour12}:${m} ${ampm}`;
}

export default function StudentRoutinePage() {
  const [schedule, setSchedule] = useState<DaySchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/student/routine")
      .then((res) => res.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setSchedule(d);
        setLoading(false);
      })
      .catch(() => {
        setError("Failed to load routine");
        setLoading(false);
      });
  }, []);

  const todayIndex = new Date().getDay();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
        Loading routine...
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
        <CalendarDays className="size-5" />
        <h1 className="text-2xl font-bold">Class Routine</h1>
      </div>

      <div className="space-y-4">
        {schedule.map((day) => (
          <Card
            key={day.dayOfWeek}
            className={day.dayOfWeek === todayIndex ? "border-primary ring-primary/20 ring-1" : ""}
          >
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">{day.day}</CardTitle>
                {day.dayOfWeek === todayIndex && (
                  <Badge variant="default" className="text-xs">
                    Today
                  </Badge>
                )}
                {day.periods.length === 0 && (
                  <Badge variant="secondary" className="text-xs">
                    No classes
                  </Badge>
                )}
              </div>
            </CardHeader>
            {day.periods.length > 0 && (
              <CardContent className="pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Time</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead className="text-right">Teacher</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {day.periods.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-mono text-sm">
                          {formatTime(p.startTime)} — {formatTime(p.endTime)}
                        </TableCell>
                        <TableCell className="font-medium">
                          {p.subject}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-right text-sm">
                          {p.teacher === "—"
                            ? "—"
                            : p.teacher.split("@")[0]}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

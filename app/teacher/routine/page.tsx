"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface RoutinePeriod {
  id: string;
  startTime: string;
  endTime: string;
  subject: string;
  class: string;
  section: string;
}

interface DaySchedule {
  day: string;
  dayOfWeek: number;
  periods: RoutinePeriod[];
}

function formatTime(timeStr: string) {
  // Handle PostgreSQL time format (HH:MM:SS)
  const parts = timeStr.split(":");
  const h = parseInt(parts[0], 10);
  const m = parts[1] ?? "00";
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 || 12;
  return `${hour12}:${m} ${period}`;
}

export default function RoutinePage() {
  const [schedule, setSchedule] = useState<DaySchedule[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const res = await fetch("/api/teacher/routine");
      if (!res.ok || cancelled) {
        toast.error("Failed to load routine");
        return;
      }
      const data: DaySchedule[] = await res.json();
      setSchedule(data);
      setLoading(false);
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const todayIndex = new Date().getDay(); // 0=Sun, 1=Mon, ...

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground text-sm">Loading routine...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Weekly Class Routine</h1>

      {schedule.every((d) => d.periods.length === 0) ? (
        <p className="text-muted-foreground text-sm">
          No routine entries found. Contact an admin to set up your schedule.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {schedule.map((day) => (
            <Card
              key={day.dayOfWeek}
              className={
                day.dayOfWeek === todayIndex ? "ring-primary ring-2" : ""
              }
            >
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-base">
                  <span>{day.day}</span>
                  {day.dayOfWeek === todayIndex && (
                    <Badge variant="default" className="text-xs">
                      Today
                    </Badge>
                  )}
                  {day.periods.length > 0 && (
                    <Badge variant="secondary" className="text-xs">
                      {day.periods.length} periods
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {day.periods.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No classes</p>
                ) : (
                  <div className="space-y-2">
                    {day.periods.map((p) => (
                      <div
                        key={p.id}
                        className="bg-muted/50 flex items-center justify-between rounded-md px-3 py-2"
                      >
                        <div>
                          <p className="text-sm font-medium">{p.subject}</p>
                          <p className="text-muted-foreground text-xs">
                            {p.class} — {p.section}
                          </p>
                        </div>
                        <span className="text-muted-foreground text-xs whitespace-nowrap">
                          {formatTime(p.startTime)} – {formatTime(p.endTime)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

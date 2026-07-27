"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Check, Clock, X } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const STATUS_OPTIONS = [
  {
    value: "PRESENT",
    label: "Present",
    icon: Check,
    color: "bg-green-100 text-green-800",
  },
  {
    value: "LATE",
    label: "Late",
    icon: Clock,
    color: "bg-yellow-100 text-yellow-800",
  },
  {
    value: "ABSENT",
    label: "Absent",
    icon: X,
    color: "bg-red-100 text-red-800",
  },
] as const;

export default function CheckInPage() {
  const [currentStatus, setCurrentStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const res = await fetch("/api/teacher/attendance/self");
      if (!res.ok || cancelled) return;
      const data = await res.json();
      setCurrentStatus(data.status);
      setLoading(false);
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCheckIn = async (status: "PRESENT" | "LATE" | "ABSENT") => {
    setSaving(true);
    try {
      const res = await fetch("/api/teacher/attendance/self", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      setCurrentStatus(status);
      toast.success(`Checked in as ${status.toLowerCase()}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to check in");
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
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My Check-in</h1>

      {currentStatus ? (
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Already Checked In</CardTitle>
            <CardDescription>
              Today&apos;s attendance has been recorded.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <span className="text-sm">Status:</span>
              <Badge
                variant="secondary"
                className={
                  currentStatus === "PRESENT"
                    ? "bg-green-100 text-green-800"
                    : currentStatus === "LATE"
                      ? "bg-yellow-100 text-yellow-800"
                      : "bg-red-100 text-red-800"
                }
              >
                {currentStatus}
              </Badge>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Daily Check-in</CardTitle>
            <CardDescription>
              Mark your attendance for today. You can only check in once per
              day.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              {STATUS_OPTIONS.map(({ value, label, icon: Icon, color }) => (
                <button
                  key={value}
                  disabled={saving}
                  onClick={() => handleCheckIn(value)}
                  className={`hover:bg-accent flex flex-col items-center gap-2 rounded-lg border p-4 transition-colors disabled:opacity-50`}
                >
                  <div className={`rounded-full p-2 ${color}`}>
                    <Icon className="size-5" />
                  </div>
                  <span className="text-sm font-medium">{label}</span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

type Step = "verify" | "register";

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const emailFromUrl = searchParams.get("email") ?? "";

  const [step, setStep] = useState<Step>("verify");
  const [email, setEmail] = useState(emailFromUrl);
  const [loading, setLoading] = useState(false);

  // Verified user info
  const [verifiedRole, setVerifiedRole] = useState("");
  const [verifiedFullName, setVerifiedFullName] = useState("");

  // Registration fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const doVerifyEmail = async (emailToVerify?: string) => {
    const targetEmail = (emailToVerify ?? email).trim();
    if (!targetEmail) {
      toast.error("Please enter your email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/staff/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Verification failed.");
        return;
      }

      setVerifiedRole(data.role);
      setVerifiedFullName(data.fullName ?? "");
      setFullName(data.fullName ?? "");
      toast.success("Email verified! Now set your password.");
      setStep("register");
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Auto-verify if email came from URL (e.g. OAuth redirect)
  useEffect(() => {
    if (emailFromUrl && step === "verify") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void doVerifyEmail(emailFromUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emailFromUrl]);

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doVerifyEmail();
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    if (!fullName.trim()) {
      toast.error("Full name is required.");
      return;
    }
    if (!phone.trim()) {
      toast.error("Phone number is required.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/staff/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          fullName: fullName.trim(),
          phone: phone.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg =
          typeof data.error === "object"
            ? Object.values(data.error).flat().join(", ")
            : data.error;
        toast.error(msg || "Registration failed.");
        return;
      }

      toast.success("Registration complete! Redirecting...");
      router.push(data.redirect);
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-muted/30 flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-xl">
            {step === "verify" ? "Staff Registration" : "Set Your Password"}
          </CardTitle>
          <CardDescription>
            {step === "verify"
              ? "Enter the email assigned by your administrator to verify your account."
              : `Welcome, ${verifiedFullName || email}. Create your password to continue.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* ─── Step 1: Verify Email ─── */}
          {step === "verify" && (
            <form onSubmit={handleVerifySubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">
                  Administrator-assigned email
                </label>
                <Input
                  type="email"
                  placeholder="you@school.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={loading || !email.trim()}
              >
                {loading ? "Verifying..." : "Verify Email"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => router.push("/login")}
              >
                Back to login
              </Button>
            </form>
          )}

          {/* ─── Step 2: Registration Form ─── */}
          {step === "register" && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{verifiedRole}</Badge>
                <span className="text-muted-foreground text-sm">{email}</span>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Full Name</label>
                <Input
                  placeholder="Your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Phone Number</label>
                <Input
                  type="tel"
                  placeholder="Your phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Password</label>
                <Input
                  type="password"
                  placeholder="Min 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Confirm Password</label>
                <Input
                  type="password"
                  placeholder="Confirm your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={loading}
              >
                {loading ? "Registering..." : "Complete Registration"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => {
                  setStep("verify");
                  setVerifiedRole("");
                  setVerifiedFullName("");
                }}
              >
                Use a different email
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

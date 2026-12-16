"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase-browser";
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
import { GoogleIcon } from "@/components/google-icon";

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

  const doVerifyEmail = useCallback(async (emailToVerify?: string) => {
    const supabase = createBrowserClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const targetEmail = (emailToVerify ?? email ?? session?.user?.email ?? "").trim();
    if (!targetEmail) {
      toast.error("Please verify your email with Google first.");
      return;
    }

    if (
      !session?.access_token ||
      session.user?.email?.toLowerCase() !== targetEmail.toLowerCase()
    ) {
      toast.error("Please verify email ownership using Google Sign-In first.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/staff/verify-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ email: targetEmail }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Verification failed.");
        return;
      }

      setEmail(data.email ?? targetEmail);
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
  }, [email]);

  // Handle Google OAuth code/hash callback or existing session on /register
  useEffect(() => {
    const code = searchParams.get("code");
    const hasHash =
      typeof window !== "undefined" &&
      window.location.hash.includes("access_token");

    async function init() {
      const supabase = createBrowserClient();
      if (code) {
        await supabase.auth.exchangeCodeForSession(code);
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.user?.email && step === "verify") {
        const candidateEmail = emailFromUrl || session.user.email;
        if (session.user.email.toLowerCase() === candidateEmail.toLowerCase()) {
          void doVerifyEmail(candidateEmail);
        }
      } else if (hasHash && session?.user?.email && step === "verify") {
        void doVerifyEmail(session.user.email);
      }
    }

    if (emailFromUrl || code || hasHash) {
      void init();
    }
  }, [emailFromUrl, searchParams, step, doVerifyEmail]);

  const handleGoogleVerify = async () => {
    const supabase = createBrowserClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/register`,
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });
    if (error) {
      toast.error("Could not start Google verification. Please try again.");
    }
  };

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void doVerifyEmail();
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

    const supabase = createBrowserClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      toast.error("Verification session expired. Please verify with Google again.");
      setStep("verify");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/staff/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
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
              ? "Verify your administrator-assigned Google email to continue."
              : `Welcome, ${verifiedFullName || email}. Create your password to continue.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* ─── Step 1: Verify Email ─── */}
          {step === "verify" && (
            <form onSubmit={handleVerifySubmit} className="space-y-4">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={handleGoogleVerify}
              >
                <GoogleIcon className="mr-2 size-4" />
                Verify with Google
              </Button>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">
                  Or continue with already-verified email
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
                {loading ? "Verifying..." : "Continue"}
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

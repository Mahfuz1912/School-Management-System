"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ShieldCheck, Mail, Lock, ArrowLeft, ArrowRight } from "lucide-react";
import { createBrowserClient } from "@/lib/supabase-browser";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleIcon } from "@/components/google-icon";

export default function SuperAdminLoginPage() {
  return (
    <Suspense>
      <SuperAdminLoginForm />
    </Suspense>
  );
}

function SuperAdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const verifyGoogleSessionToken = useCallback(
    async (accessToken: string) => {
      const res = await fetch("/api/auth/google/callback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ requiredRole: "SUPER_ADMIN" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Super Admin access denied.");
        const supabase = createBrowserClient();
        await supabase.auth.signOut();
        return;
      }
      toast.success("Welcome, Super Admin!");
      router.push(data.redirect || "/super-admin/dashboard");
    },
    [router],
  );

  // Handle Google OAuth return (PKCE ?code=... or implicit #access_token=...)
  useEffect(() => {
    const code = searchParams.get("code");
    const hasHashToken =
      typeof window !== "undefined" &&
      window.location.hash.includes("access_token");

    if (!code && !hasHashToken) return;

    let cancelled = false;
    (async () => {
      try {
        const supabase = createBrowserClient();
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            if (!cancelled) {
              toast.error("Google authentication failed. Please try again.");
            }
            return;
          }
        }
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!cancelled && session?.access_token) {
          await verifyGoogleSessionToken(session.access_token);
        }
      } catch {
        if (!cancelled) toast.error("Failed to verify Google login.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams, verifyGoogleSessionToken]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          requiredRole: "SUPER_ADMIN",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(
          typeof data.error === "string" ? data.error : "Login failed",
        );
        return;
      }
      toast.success("Signed in as Super Admin");
      router.push(data.redirect || "/super-admin/dashboard");
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    const supabase = createBrowserClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/super-admin/login`,
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });
    if (error) {
      toast.error(error.message || "Google sign-in failed");
    }
  };

  return (
    <div className="bg-muted/30 flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <Link
          href="/"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm"
        >
          <ArrowLeft className="size-4" />
          Back to Main Page
        </Link>

        <Card>
          <CardHeader className="text-center">
            <div className="bg-primary text-primary-foreground mx-auto mb-3 flex size-12 items-center justify-center rounded-xl">
              <ShieldCheck className="size-6" />
            </div>
            <CardTitle className="text-2xl">Super Admin Login</CardTitle>
            <p className="text-muted-foreground text-sm">
              Platform control panel for approving schools &amp; managing SaaS
              packages.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full"
              onClick={handleGoogleSignIn}
            >
              <GoogleIcon className="mr-2 size-4" />
              Sign in with Google (Super Admin)
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="bg-background w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card text-muted-foreground px-2">
                  or email &amp; password
                </span>
              </div>
            </div>

            <form onSubmit={handlePasswordLogin} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="super-admin-email">Super Admin Email</Label>
                <div className="relative">
                  <Mail className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                  <Input
                    id="super-admin-email"
                    type="email"
                    required
                    placeholder="superadmin@yourdomain.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="super-admin-password">Password</Label>
                <div className="relative">
                  <Lock className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                  <Input
                    id="super-admin-password"
                    type="password"
                    required
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <Button type="submit" className="h-11 w-full" disabled={loading}>
                {loading ? (
                  "Verifying..."
                ) : (
                  <>
                    Sign In to Super Admin
                    <ArrowRight className="ml-2 size-4" />
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

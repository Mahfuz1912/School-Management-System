"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Building2,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { createBrowserClient } from "@/lib/supabase-browser";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleIcon } from "@/components/google-icon";

export function SaasPlatformLogin() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPortal =
    searchParams.get("portal") === "super-admin" ||
    searchParams.get("oauth") === "super_admin"
      ? "super-admin"
      : "buyer";

  const [portalTab, setPortalTab] = useState<"buyer" | "super-admin">(
    initialPortal,
  );
  const [buyerAuthMode, setBuyerAuthMode] = useState<"login" | "register">(
    "login",
  );

  // Buyer fields
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPassword, setBuyerPassword] = useState("");
  const [buyerLoading, setBuyerLoading] = useState(false);

  // Super Admin fields
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminLoading, setAdminLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const paramNext = searchParams.get("next");
  const safeNext =
    paramNext &&
    paramNext.startsWith("/") &&
    !paramNext.startsWith("//") &&
    !paramNext.startsWith("/login")
      ? paramNext
      : null;

  const completeOAuthLogin = useCallback(
    async (accessToken: string, roleType: "buyer" | "super-admin") => {
      if (roleType === "super-admin") {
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
          const msg = data.error || "Super Admin access denied.";
          setAuthError(msg);
          toast.error(msg);
          const supabase = createBrowserClient();
          await supabase.auth.signOut();
          return;
        }
        toast.success("Welcome, Super Admin!");
        router.push(data.redirect || "/super-admin/dashboard");
        router.refresh();
        return;
      }

      const gRes = await fetch("/api/saas/buyer-auth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ mode: "google" }),
      });
      const gData = await gRes.json();
      if (!gRes.ok) {
        const msg =
          typeof gData?.error === "string"
            ? gData.error
            : "Google sign-in failed.";
        setAuthError(msg);
        toast.error(msg);
        const supabase = createBrowserClient();
        await supabase.auth.signOut();
        return;
      }

      const storedNext =
        typeof window !== "undefined"
          ? window.sessionStorage.getItem("buyer_auth_next")
          : null;
      const targetNext =
        safeNext ||
        (storedNext &&
        storedNext.startsWith("/") &&
        !storedNext.startsWith("//") &&
        !storedNext.startsWith("/login")
          ? storedNext
          : null);
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem("buyer_auth_next");
      }

      toast.success("Signed in successfully!");
      router.push(targetNext || "/account");
      router.refresh();
    },
    [router, safeNext],
  );

  // Handle Google OAuth return (?code=... or #access_token=...)
  useEffect(() => {
    const code = searchParams.get("code");
    const oauthType = searchParams.get("oauth");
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
              setAuthError("Google authentication failed. Please try again.");
            }
            return;
          }
        }
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!cancelled && session?.access_token) {
          const targetRole =
            oauthType === "super_admin" ? "super-admin" : "buyer";
          await completeOAuthLogin(session.access_token, targetRole);
        }
      } catch {
        if (!cancelled) {
          setAuthError("Failed to verify Google login.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [completeOAuthLogin, searchParams]);

  const handleBuyerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setBuyerLoading(true);
    try {
      const res = await fetch("/api/saas/buyer-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: buyerAuthMode,
          ...(buyerAuthMode === "register" ? { fullName: buyerName } : {}),
          email: buyerEmail,
          password: buyerPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Authentication failed");
      }
      toast.success(
        buyerAuthMode === "register"
          ? "Account created!"
          : "Signed in successfully!",
      );
      router.push(safeNext || "/account");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Authentication failed";
      setAuthError(msg);
      toast.error(msg);
    } finally {
      setBuyerLoading(false);
    }
  };

  const handleSuperAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAdminLoading(true);
    try {
      const res = await fetch("/api/auth/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: adminEmail,
          password: adminPassword,
          requiredRole: "SUPER_ADMIN",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg =
          typeof data.error === "string" ? data.error : "Login failed";
        setAuthError(msg);
        toast.error(msg);
        return;
      }
      toast.success("Signed in as Super Admin");
      router.push(data.redirect || "/super-admin/dashboard");
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setAdminLoading(false);
    }
  };

  const handleGoogleClick = async (roleType: "buyer" | "super-admin") => {
    setAuthError(null);
    if (typeof window !== "undefined") {
      if (roleType === "buyer" && safeNext) {
        window.sessionStorage.setItem("buyer_auth_next", safeNext);
      } else {
        window.sessionStorage.removeItem("buyer_auth_next");
      }
    }
    const params = new URLSearchParams({
      oauth: roleType === "super-admin" ? "super_admin" : "buyer",
    });
    if (roleType === "buyer" && safeNext) {
      params.set("next", safeNext);
    }
    const supabase = createBrowserClient();
    await supabase.auth.signOut();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/login?${params.toString()}`,
        queryParams: {
          access_type: "offline",
          prompt: "select_account",
        },
      },
    });
    if (error) {
      toast.error(error.message || "Google sign-in failed");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-950"
          >
            <ArrowLeft className="size-4" />
            Back to Home
          </Link>
          <Link
            href="/schools"
            className="text-xs font-medium text-slate-500 hover:text-slate-950 hover:underline"
          >
            School Portals →
          </Link>
        </div>

        <div className="text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-950 text-amber-400 shadow-sm">
            <GraduationCap className="size-6" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
            SUPA Campus Sign In
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Choose Buyer Login or Super Admin Login to continue
          </p>
        </div>

        <Card className="rounded-2xl border-slate-200 bg-white shadow-sm">
          <CardHeader className="pb-4">
            {/* Buyer vs Super Admin Toggle */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setPortalTab("buyer");
                  setAuthError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                  portalTab === "buyer"
                    ? "bg-slate-950 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-950"
                }`}
              >
                <Building2 className="size-3.5 text-amber-400" />
                Buyer Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setPortalTab("super-admin");
                  setAuthError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                  portalTab === "super-admin"
                    ? "bg-slate-950 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-950"
                }`}
              >
                <ShieldCheck className="size-3.5 text-amber-400" />
                Super Admin Login
              </button>
            </div>
            <CardTitle className="pt-3 text-center text-base font-bold text-slate-950">
              {portalTab === "buyer"
                ? buyerAuthMode === "login"
                  ? "School Buyer Sign In"
                  : "Create Buyer Account"
                : "Platform Super Admin"}
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            {authError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {authError}
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              className="h-11 w-full border-slate-200"
              onClick={() => void handleGoogleClick(portalTab)}
            >
              <GoogleIcon className="mr-2 size-4" />
              Continue with Google
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-slate-500">
                  or email &amp; password
                </span>
              </div>
            </div>

            {portalTab === "buyer" ? (
              <>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setBuyerAuthMode("login")}
                    className={`rounded-md py-1.5 text-xs font-medium ${
                      buyerAuthMode === "login"
                        ? "bg-white text-slate-950 shadow-xs"
                        : "text-slate-500"
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuyerAuthMode("register")}
                    className={`rounded-md py-1.5 text-xs font-medium ${
                      buyerAuthMode === "register"
                        ? "bg-white text-slate-950 shadow-xs"
                        : "text-slate-500"
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                <form onSubmit={handleBuyerSubmit} className="space-y-3">
                  {buyerAuthMode === "register" && (
                    <div className="space-y-1">
                      <Label htmlFor="login-buyer-name">Your Full Name *</Label>
                      <div className="relative">
                        <User className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                        <Input
                          id="login-buyer-name"
                          required
                          placeholder="e.g. Rahim Uddin"
                          value={buyerName}
                          onChange={(e) => setBuyerName(e.target.value)}
                          className="pl-9"
                        />
                      </div>
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label htmlFor="login-buyer-email">Email Address *</Label>
                    <div className="relative">
                      <Mail className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        id="login-buyer-email"
                        type="email"
                        required
                        placeholder="buyer@yourschool.edu"
                        value={buyerEmail}
                        onChange={(e) => setBuyerEmail(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="login-buyer-password">Password *</Label>
                    <div className="relative">
                      <Lock className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        id="login-buyer-password"
                        type="password"
                        required
                        minLength={6}
                        placeholder="Minimum 6 characters"
                        value={buyerPassword}
                        onChange={(e) => setBuyerPassword(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>
                  <Button
                    type="submit"
                    className="h-10 w-full bg-slate-950 text-white hover:bg-slate-800"
                    disabled={buyerLoading}
                  >
                    {buyerLoading
                      ? "Please wait..."
                      : buyerAuthMode === "login"
                        ? "Login"
                        : "Create Account"}
                  </Button>
                </form>
              </>
            ) : (
              <form onSubmit={handleSuperAdminSubmit} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="sa-login-email">Super Admin Email</Label>
                  <div className="relative">
                    <Mail className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="sa-login-email"
                      type="email"
                      required
                      placeholder="owner@platform.com"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="sa-login-password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="sa-login-password"
                      type="password"
                      required
                      placeholder="••••••••"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  className="h-10 w-full bg-slate-950 text-white hover:bg-slate-800"
                  disabled={adminLoading}
                >
                  {adminLoading ? "Signing in..." : "Sign In as Super Admin"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

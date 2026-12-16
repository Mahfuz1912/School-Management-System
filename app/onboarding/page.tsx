"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  GraduationCap,
  Building2,
  CheckCircle2,
  XCircle,
  Loader2,
  ArrowLeft,
  Check,
  Clock,
  Lock,
  LogOut,
  ExternalLink,
} from "lucide-react";
import { createBrowserClient } from "@/lib/supabase-browser";
import {
  SAAS_PACKAGES,
  type BillingCycleKey,
  type PlanTierKey,
  getPackageByTier,
  getPackagePrice,
} from "@/lib/plans";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { GoogleIcon } from "@/components/google-icon";

interface BuyerState {
  authenticated: boolean;
  user: {
    id: string;
    fullName: string | null;
    email: string | null;
    role: string;
  } | null;
  school: {
    id: string;
    slug: string;
    name: string;
    eiin: string;
    status: "PENDING" | "TRIAL" | "ACTIVE" | "SUSPENDED" | "REJECTED";
    planTier: PlanTierKey;
    requestedPlan: PlanTierKey | null;
    billingCycle: BillingCycleKey;
    monthlyPrice: number;
  } | null;
}

function toSlugPreview(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export default function SchoolOnboardingPage() {
  return (
    <Suspense>
      <OnboardingContent />
    </Suspense>
  );
}

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramPlan = searchParams.get("plan")?.toUpperCase();
  const paramBilling = searchParams.get("billing")?.toUpperCase();
  const initialPlan: PlanTierKey =
    paramPlan === "TRIAL" ||
    paramPlan === "BASIC" ||
    paramPlan === "PRO" ||
    paramPlan === "ENTERPRISE"
      ? paramPlan
      : "PRO";
  const initialBilling: BillingCycleKey =
    paramBilling === "YEARLY" ? "YEARLY" : "MONTHLY";

  const [buyer, setBuyer] = useState<BuyerState | null>(null);
  const [loadingBuyer, setLoadingBuyer] = useState(true);

  // Step 1: Buyer Login / Register state
  const [authTab, setAuthTab] = useState<"register" | "login">("register");
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPassword, setBuyerPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Step 2: Package + School Form state
  const [selectedPlan, setSelectedPlan] = useState<PlanTierKey>(initialPlan);
  const [billingCycle, setBillingCycle] = useState<BillingCycleKey>(initialBilling);
  const [schoolName, setSchoolName] = useState("");
  const [eiin, setEiin] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [principalName, setPrincipalName] = useState("");
  const [paymentNote, setPaymentNote] = useState("");

  const [slugStatus, setSlugStatus] = useState<{
    checking: boolean;
    available: boolean | null;
    reason: string | null;
  }>({ checking: false, available: null, reason: null });

  const [submitting, setSubmitting] = useState(false);

  const loadBuyerStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/saas/buyer-auth");
      const data: BuyerState = await res.json();
      setBuyer(data);
    } catch {
      setBuyer({ authenticated: false, user: null, school: null });
    } finally {
      setLoadingBuyer(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const supabase = createBrowserClient();
    const code = searchParams.get("code");
    const hasOAuthReturn =
      !!code ||
      (typeof window !== "undefined" &&
        window.location.hash.includes("access_token"));

    (async () => {
      try {
        if (code) {
          const { error: exchErr } =
            await supabase.auth.exchangeCodeForSession(code);
          if (exchErr && !cancelled) {
            setAuthError(
              exchErr.message || "Google authentication failed. Please try again.",
            );
          }
        }

        const res = await fetch("/api/saas/buyer-auth");
        const data: BuyerState = await res.json();
        if (cancelled) return;

        if (!data.authenticated) {
          const {
            data: { session },
          } = await supabase.auth.getSession();

          if (session?.access_token) {
            const gRes = await fetch("/api/saas/buyer-auth", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${session.access_token}`,
              },
              body: JSON.stringify({ mode: "google" }),
            });
            const gData = await gRes.json();

            if (gRes.ok) {
              if (!cancelled) {
                setAuthError(null);
                setBuyer(gData as BuyerState);
                setLoadingBuyer(false);
              }
              return;
            }

            // Conflicting or invalid Google account (e.g. SUPER_ADMIN / TEACHER email)
            await supabase.auth.signOut();
            if (!cancelled && hasOAuthReturn) {
              const msg =
                typeof gData?.error === "string"
                  ? gData.error
                  : "Google sign-in failed.";
              setAuthError(msg);
              toast.error(msg);
            }
          }
        }

        if (!cancelled) {
          setBuyer(data);
          setLoadingBuyer(false);
        }
      } catch {
        if (!cancelled) {
          setBuyer({ authenticated: false, user: null, school: null });
          setLoadingBuyer(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  // Debounced live slug check
  useEffect(() => {
    const clean = toSlugPreview(slug);
    const timer = setTimeout(() => {
      if (!clean || clean.length < 3) {
        setSlugStatus({
          checking: false,
          available: null,
          reason: slug ? "Slug must be at least 3 characters" : null,
        });
        return;
      }

      setSlugStatus((prev) => ({ ...prev, checking: true }));
      fetch(`/api/saas/check-slug?slug=${encodeURIComponent(clean)}`)
        .then((r) => r.json())
        .then((d) => {
          setSlugStatus({
            checking: false,
            available: !!d.slugAvailable,
            reason: d.slugReason ?? null,
          });
        })
        .catch(() => {
          setSlugStatus({ checking: false, available: null, reason: null });
        });
    }, 350);

    return () => clearTimeout(timer);
  }, [slug]);

  const handleBuyerPasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      const res = await fetch("/api/saas/buyer-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: authTab,
          ...(authTab === "register" ? { fullName: buyerName } : {}),
          email: buyerEmail,
          password: buyerPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Authentication failed");
      }
      setBuyer(data);
      toast.success(
        authTab === "register"
          ? "Account created! Now select your school package."
          : "Signed in! Continue your school setup.",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    const supabase = createBrowserClient();
    await supabase.auth.signOut();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/onboarding?plan=${selectedPlan}`,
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

  const handleSignOut = async () => {
    const supabase = createBrowserClient();
    await supabase.auth.signOut();
    await fetch("/api/auth/signout", { method: "POST" });
    setBuyer({ authenticated: false, user: null, school: null });
    toast.success("Signed out");
  };

  const handleSubmitSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/saas/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolName,
          eiin,
          slug,
          address,
          phone: phone || null,
          principalName: principalName || null,
          planTier: selectedPlan,
          billingCycle,
          paymentNote: paymentNote || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit application");
      }
      toast.success(
        "Application submitted! Waiting for Super Admin approval.",
      );
      await loadBuyerStatus();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedPkg = getPackageByTier(selectedPlan);
  const activePrice = getPackagePrice(selectedPlan, billingCycle);

  return (
    <div className="bg-muted/30 min-h-screen px-4 py-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm"
          >
            <ArrowLeft className="size-4" />
            Back to Main Page
          </Link>

          {buyer?.authenticated && (
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground text-xs">
                Signed in as{" "}
                <strong className="text-foreground">
                  {buyer.user?.email}
                </strong>
              </span>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="mr-1.5 size-3.5" />
                Sign Out
              </Button>
            </div>
          )}
        </div>

        <div className="text-center">
          <div className="bg-primary text-primary-foreground mx-auto mb-3 flex size-12 items-center justify-center rounded-xl">
            <GraduationCap className="size-6" />
          </div>
          <h1 className="text-3xl font-bold">
            Purchase &amp; Register School Portal
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            1. Sign In (Mandatory) → 2. Choose Your Package → 3. Super Admin
            Approval
          </p>
        </div>

        {loadingBuyer ? (
          <div className="text-muted-foreground flex items-center justify-center py-16 text-sm">
            Checking session...
          </div>
        ) : !buyer?.authenticated ? (
          /* ── STEP 1: MANDATORY LOGIN ── */
          <Card className="mx-auto max-w-md">
            <CardHeader className="text-center">
              <div className="bg-primary/10 text-primary mx-auto mb-2 flex size-10 items-center justify-center rounded-full">
                <Lock className="size-5" />
              </div>
              <CardTitle className="text-lg">
                Step 1: Sign In to Continue
              </CardTitle>
              <p className="text-muted-foreground text-xs">
                Login is required before choosing a package and submitting your
                school setup request.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {authError && (
                <div className="bg-destructive/10 border-destructive/30 text-destructive rounded-lg border px-3 py-2.5 text-xs">
                  {authError}
                </div>
              )}

              <Button
                type="button"
                variant="outline"
                className="h-11 w-full"
                onClick={handleGoogleLogin}
              >
                <GoogleIcon className="mr-2 size-4" />
                Continue with Google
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

              <div className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => setAuthTab("register")}
                  className={`rounded-md py-1.5 text-xs font-medium ${
                    authTab === "register"
                      ? "bg-background shadow-xs"
                      : "text-muted-foreground"
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab("login")}
                  className={`rounded-md py-1.5 text-xs font-medium ${
                    authTab === "login"
                      ? "bg-background shadow-xs"
                      : "text-muted-foreground"
                  }`}
                >
                  Existing Account
                </button>
              </div>

              <form onSubmit={handleBuyerPasswordAuth} className="space-y-3">
                {authTab === "register" && (
                  <div className="space-y-1">
                    <Label htmlFor="buyer-name">Your Full Name *</Label>
                    <Input
                      id="buyer-name"
                      required
                      placeholder="e.g. Rahim Uddin"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <Label htmlFor="buyer-email">Email Address *</Label>
                  <Input
                    id="buyer-email"
                    type="email"
                    required
                    placeholder="admin@yourschool.edu"
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="buyer-password">Password *</Label>
                  <Input
                    id="buyer-password"
                    type="password"
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    value={buyerPassword}
                    onChange={(e) => setBuyerPassword(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  className="h-10 w-full"
                  disabled={authLoading}
                >
                  {authLoading
                    ? "Please wait..."
                    : authTab === "register"
                      ? "Create Account & Choose Package"
                      : "Sign In & Choose Package"}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : buyer.school ? (
          /* ── STEP 3: APPLICATION SUBMITTED / STATUS VIEW ── */
          <Card className="mx-auto max-w-xl">
            <CardHeader className="text-center">
              <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-200">
                {buyer.school.status === "ACTIVE" ||
                buyer.school.status === "TRIAL" ? (
                  <CheckCircle2 className="size-6 text-emerald-600" />
                ) : (
                  <Clock className="size-6" />
                )}
              </div>
              <CardTitle className="text-xl">{buyer.school.name}</CardTitle>
              <div className="pt-1">
                <Badge
                  variant={
                    buyer.school.status === "ACTIVE" ||
                    buyer.school.status === "TRIAL"
                      ? "default"
                      : buyer.school.status === "REJECTED" ||
                          buyer.school.status === "SUSPENDED"
                        ? "destructive"
                        : "secondary"
                  }
                >
                  Status: {buyer.school.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="bg-muted/50 space-y-2 rounded-lg border p-4">
                <p>
                  <span className="text-muted-foreground">Portal URL: </span>
                  <span className="font-mono font-medium">
                    /{buyer.school.slug}
                  </span>
                </p>
                <p>
                  <span className="text-muted-foreground">EIIN: </span>
                  {buyer.school.eiin}
                </p>
                <p>
                  <span className="text-muted-foreground">
                    Selected Package:{" "}
                  </span>
                  <strong>
                    {
                      getPackageByTier(
                        buyer.school.requestedPlan || buyer.school.planTier,
                      ).name
                    }
                  </strong>{" "}
                  ({buyer.school.billingCycle} · ৳
                  {buyer.school.monthlyPrice.toLocaleString()})
                </p>
              </div>

              {buyer.school.status === "PENDING" && (
                <div className="space-y-3 text-center">
                  <p className="text-muted-foreground">
                    Your school package request has been submitted and is waiting
                    for <strong>Super Admin approval</strong>. Once approved,
                    you can launch your school dashboard.
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => void loadBuyerStatus()}
                  >
                    Refresh Approval Status
                  </Button>
                </div>
              )}

              {(buyer.school.status === "ACTIVE" ||
                buyer.school.status === "TRIAL") && (
                <div className="flex flex-wrap justify-center gap-3">
                  <Button onClick={() => router.push("/account")}>
                    Open Buyer Dashboard
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      router.push(`/${buyer.school!.slug}/admin/dashboard`)
                    }
                  >
                    Open School Admin
                  </Button>
                  <Button asChild variant="outline">
                    <Link href={`/${buyer.school.slug}`}>
                      Visit Public Portal
                      <ExternalLink className="ml-1.5 size-4" />
                    </Link>
                  </Button>
                </div>
              )}

              {buyer.school.status === "PENDING" && (
                <div className="pt-2 text-center">
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => router.push("/account")}
                  >
                    View Billing &amp; Purchase History in Buyer Dashboard
                  </Button>
                </div>
              )}

              {(buyer.school.status === "REJECTED" ||
                buyer.school.status === "SUSPENDED") && (
                <p className="text-destructive text-center">
                  This school application is currently {buyer.school.status}.
                  Please contact platform support.
                </p>
              )}
            </CardContent>
          </Card>
        ) : (
          /* ── STEP 2: PACKAGE SELECTION + SCHOOL DETAILS ── */
          <form onSubmit={handleSubmitSchool} className="space-y-6">
            <Card>
              <CardHeader className="flex flex-wrap items-center justify-between gap-3 sm:flex-row">
                <div>
                  <CardTitle className="text-lg">
                    Step 2: Choose Your Package
                  </CardTitle>
                  <p className="text-muted-foreground text-xs">
                    Select the package that matches your school size. Super
                    Admin will review and approve your request.
                  </p>
                </div>
                <div className="bg-muted flex rounded-lg p-1">
                  <button
                    type="button"
                    onClick={() => setBillingCycle("MONTHLY")}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                      billingCycle === "MONTHLY"
                        ? "bg-background shadow-xs"
                        : "text-muted-foreground"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle("YEARLY")}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                      billingCycle === "YEARLY"
                        ? "bg-background shadow-xs"
                        : "text-muted-foreground"
                    }`}
                  >
                    Yearly (2 Months Free)
                  </button>
                </div>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {SAAS_PACKAGES.map((pkg) => {
                  const price =
                    billingCycle === "YEARLY"
                      ? pkg.yearlyPrice
                      : pkg.monthlyPrice;
                  const isSelected = selectedPlan === pkg.tier;
                  return (
                    <button
                      key={pkg.tier}
                      type="button"
                      onClick={() => setSelectedPlan(pkg.tier)}
                      className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                        isSelected
                          ? "border-primary bg-primary/5 ring-primary/20 ring-2"
                          : "hover:border-primary/40"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{pkg.name}</span>
                          <Badge
                            variant={isSelected ? "default" : "secondary"}
                            className="text-[10px]"
                          >
                            {pkg.badge}
                          </Badge>
                        </div>
                        <p className="mt-2 text-2xl font-bold">
                          ৳{price.toLocaleString()}
                          <span className="text-muted-foreground text-xs font-normal">
                            /{billingCycle === "YEARLY" ? "yr" : "mo"}
                          </span>
                        </p>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {pkg.tagline}
                        </p>
                        <div className="mt-3 space-y-1.5 border-t pt-3">
                          {pkg.features.map((feat) => (
                            <div
                              key={feat}
                              className="flex items-start gap-1.5 text-xs"
                            >
                              <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                              <span>{feat}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Building2 className="size-5" />
                  Step 3: School Information &amp; Order Submission
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="school-name">School Name *</Label>
                    <Input
                      id="school-name"
                      required
                      placeholder="e.g. Greenwood International School"
                      value={schoolName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSchoolName(val);
                        if (!slugTouched) setSlug(toSlugPreview(val));
                      }}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="school-eiin">EIIN / School Code *</Label>
                    <Input
                      id="school-eiin"
                      required
                      placeholder="e.g. 108452"
                      value={eiin}
                      onChange={(e) => setEiin(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="school-slug">Portal URL Slug *</Label>
                    <Input
                      id="school-slug"
                      required
                      placeholder="greenwood-school"
                      value={slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setSlug(toSlugPreview(e.target.value));
                      }}
                    />
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-muted-foreground font-mono">
                        /{toSlugPreview(slug) || "your-school"}
                      </span>
                      {slugStatus.checking ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : slugStatus.available === true ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600">
                          <CheckCircle2 className="size-3.5" /> Available
                        </span>
                      ) : slugStatus.reason ? (
                        <span className="text-destructive inline-flex items-center gap-1">
                          <XCircle className="size-3.5" /> {slugStatus.reason}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="school-address">School Address *</Label>
                    <Input
                      id="school-address"
                      required
                      placeholder="House, Road, City"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="contact-phone">Contact Phone</Label>
                    <Input
                      id="contact-phone"
                      placeholder="+8801XXXXXXXXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="principal-name">Principal Name</Label>
                    <Input
                      id="principal-name"
                      placeholder="Dr. Rahman"
                      value={principalName}
                      onChange={(e) => setPrincipalName(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="payment-note">
                      Payment / Transaction Reference or Note (optional)
                    </Label>
                    <Input
                      id="payment-note"
                      placeholder="e.g. bKash TrxID / Bank Ref / Request note for Super Admin"
                      value={paymentNote}
                      onChange={(e) => setPaymentNote(e.target.value)}
                    />
                  </div>
                </div>

                <div className="bg-muted/50 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm">
                  <div>
                    <span className="text-muted-foreground">
                      Selected Package:{" "}
                    </span>
                    <strong>{selectedPkg.name}</strong> ({billingCycle})
                  </div>
                  <div className="text-lg font-bold">
                    ৳{activePrice.toLocaleString()}
                    <span className="text-muted-foreground text-xs font-normal">
                      /{billingCycle === "YEARLY" ? "year" : "month"}
                    </span>
                  </div>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={submitting || slugStatus.available === false}
                >
                  {submitting
                    ? "Submitting Application..."
                    : "Submit Request for Super Admin Approval"}
                </Button>
              </CardContent>
            </Card>
          </form>
        )}
      </div>
    </div>
  );
}

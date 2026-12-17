"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase-browser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { GoogleIcon } from "@/components/google-icon";
import { SaasPlatformLogin } from "@/components/saas-platform-login";
import { toast } from "sonner";
import {
  Shield,
  GraduationCap,
  BookOpen,
  Users,
  Baby,
  ArrowRight,
  Mail,
  Lock,
  User,
  Phone,
  KeyRound,
  ChevronRight,
  Eye,
  EyeOff,
} from "lucide-react";

type Role = "ADMIN" | "HEADTEACHER" | "TEACHER" | "STUDENT" | "PARENT";

const ROLES: { value: Role; label: string; icon: typeof Shield; desc: string }[] = [
  { value: "ADMIN", label: "Admin", icon: Shield, desc: "School administrator" },
  { value: "HEADTEACHER", label: "Headteacher", icon: GraduationCap, desc: "Head of school" },
  { value: "TEACHER", label: "Teacher", icon: BookOpen, desc: "Teaching staff" },
  { value: "STUDENT", label: "Student", icon: Users, desc: "Student portal" },
  { value: "PARENT", label: "Parent", icon: Baby, desc: "Guardian access" },
];

export default function LoginPage() {
  return (
    <Suspense>
      <LoginRouter />
    </Suspense>
  );
}

function LoginRouter() {
  const searchParams = useSearchParams();
  const schoolSlug = searchParams.get("school");

  if (!schoolSlug) {
    return <SaasPlatformLogin />;
  }

  return <LoginForm />;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Google OAuth post-auth state
  const [googleAuthEmail, setGoogleAuthEmail] = useState<string | null>(null);
  const [googleAuthId, setGoogleAuthId] = useState<string | null>(null);
  const [showEiinModal, setShowEiinModal] = useState(false);
  const [eiin, setEiin] = useState("");
  const [eiinLoading, setEiinLoading] = useState(false);
  const [eiinMode, setEiinMode] = useState<"register" | "login">("register");

  // Staff login/register state
  const [staffMode, setStaffMode] = useState<"login" | "register">("login");
  const [regStep, setRegStep] = useState<"verify" | "form">("verify");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffLoading, setStaffLoading] = useState(false);
  // Registration fields
  const [regFullName, setRegFullName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regVerifiedRole, setRegVerifiedRole] = useState("");

  // Student login state
  const [schoolSlug, setSchoolSlug] = useState(
    () => searchParams.get("school") ?? "",
  );
  const [studentId, setStudentId] = useState("");
  const [studentPassword, setStudentPassword] = useState("");
  const [studentLoading, setStudentLoading] = useState(false);

  // Student forced password change state
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [changeStudentId, setChangeStudentId] = useState("");
  const [changeStudentIdNumber, setChangeStudentIdNumber] = useState("");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changeLoading, setChangeLoading] = useState(false);

  // Parent OTP state
  const [parentPhone, setParentPhone] = useState("");
  const [parentOtp, setParentOtp] = useState("");
  const [parentStep, setParentStep] = useState<"phone" | "otp" | "results">(
    "phone",
  );
  const [parentLoading, setParentLoading] = useState(false);
  const [parentStudents, setParentStudents] = useState<
    {
      id: string;
      studentIdNumber: string;
      fullName: string;
      className: string;
      sectionName: string;
      admissionYear: number;
    }[]
  >([]);
  const [parentFormattedPhone, setParentFormattedPhone] = useState("");

  // Staff callback — verify email exists in User table using verified Supabase token
  const handleStaffCallback = useCallback(
    async (accessToken: string, oauthSchool?: string) => {
      try {
        const res = await fetch("/api/auth/google/callback", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            schoolSlug: oauthSchool || schoolSlug || undefined,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          toast.error(
            data.error || "Access denied. Your email is not registered.",
          );
          return;
        }

        // Staff without passwordHash → redirect to /register
        if (data.needsRegistration) {
          toast.info("Please complete your registration first.");
          router.push(data.redirect);
          return;
        }

        toast.success("Login successful! Redirecting...");
        router.push(data.redirect);
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    },
    [router, schoolSlug],
  );

  // Staff email+password login
  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffLoading(true);
    try {
      const res = await fetch("/api/auth/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: staffEmail,
          password: staffPassword,
          schoolSlug: schoolSlug || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Login failed.");
        return;
      }

      // Needs registration first
      if (data.needsRegistration) {
        toast.info("Please complete your registration first.");
        setStaffEmail(data.email ?? staffEmail);
        setStaffMode("register");
        setRegStep("verify");
        return;
      }

      toast.success("Login successful! Redirecting...");
      router.push(data.redirect);
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setStaffLoading(false);
    }
  };

  // Staff register: step 1 — verify email (requires verified Supabase session)
  const handleVerifyEmail = async () => {
    const supabase = createBrowserClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const targetEmail = staffEmail.trim() || session?.user?.email || "";
    if (!targetEmail) {
      toast.error("Enter your email address or verify with Google first.");
      return;
    }

    if (
      !session?.access_token ||
      session.user?.email?.toLowerCase() !== targetEmail.toLowerCase()
    ) {
      toast.error(
        "Please verify your email ownership with Google first using the button below.",
      );
      return;
    }

    setStaffLoading(true);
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
      setStaffEmail(data.email ?? targetEmail);
      setRegVerifiedRole(data.role);
      setRegFullName(data.fullName ?? "");
      toast.success("Email verified! Now set your password.");
      setRegStep("form");
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setStaffLoading(false);
    }
  };

  // Staff register: step 2 — complete registration
  const handleStaffRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regPassword !== regConfirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    if (regPassword.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }

    const supabase = createBrowserClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      toast.error("Your verification session expired. Please verify with Google again.");
      setRegStep("verify");
      return;
    }

    setStaffLoading(true);
    try {
      const res = await fetch("/api/auth/staff/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          email: staffEmail.trim(),
          password: regPassword,
          fullName: regFullName.trim(),
          phone: regPhone.trim(),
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
      setStaffLoading(false);
    }
  };

  // Reset staff mode when switching role
  const resetStaffMode = () => {
    setStaffMode("login");
    setRegStep("verify");
    setStaffEmail("");
    setStaffPassword("");
    setRegFullName("");
    setRegPhone("");
    setRegPassword("");
    setRegConfirmPassword("");
    setRegVerifiedRole("");
    setShowPassword(false);
  };

  // Handle Google OAuth callback (PKCE or implicit flow)
  const handleGoogleCallback = useCallback(
    async (code?: string) => {
      const supabase = createBrowserClient();

      // PKCE flow: exchange authorization code
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          toast.error("Google authentication failed. Please try again.");
          return;
        }
      }

      // Implicit flow: tokens are in URL hash — Supabase client auto-parses them.
      // Get session from either flow.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user?.email) {
        toast.error("Could not retrieve email from Google account.");
        return;
      }

      setGoogleAuthEmail(session.user.email);
      setGoogleAuthId(session.user.id);

      // Restore role & school from sessionStorage (persisted before OAuth redirect)
      const savedRole = (sessionStorage.getItem("oauth_role") as Role) ?? selectedRole;
      const savedSchool = sessionStorage.getItem("oauth_school") ?? schoolSlug;
      sessionStorage.removeItem("oauth_role");
      sessionStorage.removeItem("oauth_school");

      // For Admin: if already registered (Admin or Super Admin), sign in directly; otherwise prompt EIIN
      if (savedRole === "ADMIN") {
        let isAlreadyRegistered = false;
        try {
          const checkRes = await fetch("/api/auth/admin/check-email", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({}),
          });
          const checkData = await checkRes.json();
          isAlreadyRegistered = !!(checkData.registered || checkData.isSuperAdmin);
          setEiinMode(checkData.registered ? "login" : "register");
        } catch {
          setEiinMode("register");
        }
        if (isAlreadyRegistered) {
          await handleStaffCallback(session.access_token, savedSchool);
        } else {
          setShowEiinModal(true);
        }
      } else {
        // For Headteacher/Teacher: call callback API directly with verified token
        await handleStaffCallback(session.access_token, savedSchool);
      }
    },
    [selectedRole, handleStaffCallback, schoolSlug],
  );

  useEffect(() => {
    const code = searchParams.get("code");
    const hasHashToken =
      typeof window !== "undefined" &&
      window.location.hash.includes("access_token");
    if (code || hasHashToken) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      handleGoogleCallback(code ?? undefined);
    }
  }, [searchParams, handleGoogleCallback]);

  // Admin EIIN submit
  const handleEiinSubmit = async () => {
    if (!eiin.trim() || !googleAuthEmail || !googleAuthId) return;
    setEiinLoading(true);
    try {
      const supabase = createBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        toast.error("Google session expired. Please sign in with Google again.");
        setShowEiinModal(false);
        return;
      }

      const res = await fetch("/api/auth/admin/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          eiin: eiin.trim(),
        }),
      });

      const text = await res.text();
      let data: { error?: string; redirect?: string; success?: boolean };
      try {
        data = JSON.parse(text);
      } catch {
        toast.error(`Server error (${res.status}). Check server logs.`);
        console.error("Non-JSON response:", text.slice(0, 500));
        return;
      }

      if (!res.ok) {
        const msg =
          typeof data.error === "object"
            ? Object.values(data.error).flat().join(", ")
            : data.error;
        toast.error(msg || "Registration failed.");
        return;
      }

      toast.success("Admin account verified! Redirecting...");
      setShowEiinModal(false);
      router.push(data.redirect!);
    } catch (err) {
      console.error("EIIN submit error:", err);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setEiinLoading(false);
    }
  };

  // Google sign-in trigger — persist role & school so callback can read it after redirect
  const handleGoogleSignIn = async () => {
    if (selectedRole) {
      sessionStorage.setItem("oauth_role", selectedRole);
    }
    if (schoolSlug) {
      sessionStorage.setItem("oauth_school", schoolSlug);
    }
    const supabase = createBrowserClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/login`,
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });
    if (error) {
      toast.error("Could not start Google sign-in. Please try again.");
    }
  };

  // Student login
  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentLoading(true);
    try {
      const res = await fetch("/api/auth/student/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentIdNumber: studentId,
          password: studentPassword,
          ...(schoolSlug.trim() ? { schoolSlug: schoolSlug.trim() } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Login failed.");
        return;
      }

      if (data.mustChangePassword) {
        setChangeStudentId(data.studentId);
        setChangeStudentIdNumber(data.studentIdNumber);
        setOldPassword(studentPassword);
        setMustChangePassword(true);
        setStudentPassword("");
        return;
      }

      toast.success("Login successful! Redirecting...");
      router.push(data.redirect);
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setStudentLoading(false);
    }
  };

  // Student password change
  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangeLoading(true);
    try {
      const res = await fetch("/api/auth/student/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: changeStudentId,
          studentIdNumber: changeStudentIdNumber,
          oldPassword,
          newPassword,
          confirmPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg =
          typeof data.error === "object"
            ? Object.values(data.error).flat().join(", ")
            : data.error;
        toast.error(msg || "Password change failed.");
        return;
      }

      toast.success("Password updated! Redirecting...");
      setMustChangePassword(false);
      router.push(data.redirect);
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setChangeLoading(false);
    }
  };

  // Parent: request OTP via Supabase Phone Auth
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setParentLoading(true);
    const cleaned = parentPhone.replace(/\D/g, "");
    let formatted = parentPhone;
    if (cleaned.startsWith("0")) formatted = `+880${cleaned.slice(1)}`;
    else if (cleaned.startsWith("880")) formatted = `+${cleaned}`;
    else formatted = `+${cleaned}`;
    setParentFormattedPhone(formatted);
    try {
      const supabase = createBrowserClient();
      const { error } = await supabase.auth.signInWithOtp({ phone: formatted });
      if (error) {
        toast.error(error.message || "Could not send OTP.");
        return;
      }
      toast.success("OTP sent!");
      setParentStep("otp");
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setParentLoading(false);
    }
  };

  // Parent: verify OTP via Supabase Phone Auth
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setParentLoading(true);
    try {
      const supabase = createBrowserClient();
      const { error } = await supabase.auth.verifyOtp({
        phone: parentFormattedPhone,
        token: parentOtp,
        type: "sms",
      });
      if (error) {
        toast.error(error.message || "OTP verification failed.");
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        toast.error("Session error. Please try again.");
        return;
      }

      const res = await fetch("/api/auth/parent/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(
          schoolSlug.trim() ? { schoolSlug: schoolSlug.trim() } : {},
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to sign in.");
        return;
      }

      toast.success("OTP verified! Redirecting...");
      router.push(data.redirect);
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setParentLoading(false);
    }
  };

  const activeRole = ROLES.find((r) => r.value === selectedRole);

  return (
    <div className="flex min-h-screen">
      {/* Left panel — branding */}
      <div className="bg-primary hidden w-1/2 flex-col items-center justify-center p-12 lg:flex">
        <div className="max-w-md text-center text-primary-foreground">
          <div className="bg-primary-foreground/10 mx-auto mb-6 flex size-20 items-center justify-center rounded-2xl backdrop-blur-sm">
            <GraduationCap className="size-10" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">
            School Management System
          </h1>
          <p className="text-primary-foreground/70 mt-4 text-lg">
            A unified platform for administrators, teachers, students, and
            parents to manage and track academic progress.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-2xl font-bold">5</p>
              <p className="text-primary-foreground/70">Role Panels</p>
            </div>
            <div className="rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-2xl font-bold">24/7</p>
              <p className="text-primary-foreground/70">Accessibility</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex w-full items-center justify-center p-6 lg:w-1/2">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile header */}
          <div className="text-center lg:hidden">
            <div className="bg-primary/10 mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl">
              <GraduationCap className="text-primary size-7" />
            </div>
            <h1 className="text-xl font-bold">School Management System</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Sign in to your account
            </p>
          </div>

          <div className="hidden lg:block">
            <h2 className="text-2xl font-bold">Welcome back</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Select your role and sign in to continue
            </p>
          </div>

          {/* Role Selector */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
            {ROLES.map((r) => {
              const Icon = r.icon;
              const isActive = selectedRole === r.value;
              return (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => {
                    setSelectedRole(r.value);
                    resetStaffMode();
                    setParentStep("phone");
                    setParentStudents([]);
                  }}
                  className={`group flex min-w-0 flex-col items-center gap-1.5 rounded-xl border-2 px-2 py-3 text-xs font-medium transition-all ${
                    isActive
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border hover:border-primary/30 hover:bg-muted/50"
                  }`}
                >
                  <Icon
                    className={`size-5 shrink-0 transition-colors ${
                      isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                    }`}
                  />
                  <span className="max-w-full truncate leading-tight">{r.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active role label */}
          {activeRole && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <activeRole.icon className="size-4" />
              <span>
                Signing in as <span className="font-medium text-foreground">{activeRole.label}</span>
              </span>
              <span className="text-xs">— {activeRole.desc}</span>
            </div>
          )}

          <Separator />

          {/* ─── Staff: Login / Register ─── */}
          {selectedRole &&
            (selectedRole === "ADMIN" ||
              selectedRole === "HEADTEACHER" ||
              selectedRole === "TEACHER") && (
              <div className="space-y-4">
                {/* ── Admin: Google + Email/Password ── */}
                {selectedRole === "ADMIN" && (
                  <div className="space-y-4">
                    <Button
                      variant="outline"
                      className="h-11 w-full text-sm font-medium"
                      onClick={handleGoogleSignIn}
                    >
                      <GoogleIcon className="mr-2 size-4" />
                      Sign in with Google
                    </Button>

                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <span className="bg-background w-full border-t" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-background text-muted-foreground px-2">
                          or admin email &amp; password
                        </span>
                      </div>
                    </div>

                    <form onSubmit={handleStaffLogin} className="space-y-3">
                      <div className="relative">
                        <Mail className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                        <Input
                          type="email"
                          placeholder="Admin or Super Admin email"
                          value={staffEmail}
                          onChange={(e) => setStaffEmail(e.target.value)}
                          required
                          className="h-11 pl-10"
                        />
                      </div>
                      <div className="relative">
                        <Lock className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                        <Input
                          type={showPassword ? "text" : "password"}
                          placeholder="Password"
                          value={staffPassword}
                          onChange={(e) => setStaffPassword(e.target.value)}
                          required
                          className="h-11 pl-10 pr-10"
                        />
                      </div>
                      <Button
                        type="submit"
                        className="h-11 w-full"
                        disabled={staffLoading}
                      >
                        {staffLoading ? "Signing in..." : "Sign In"}
                      </Button>
                    </form>

                    <p className="text-muted-foreground text-center text-xs">
                      Registering a new school?{" "}
                      <Link
                        href="/onboarding"
                        className="text-primary font-medium underline"
                      >
                        Create School Portal (14-Day Trial)
                      </Link>
                    </p>
                  </div>
                )}

                {/* ── Headteacher / Teacher: toggle tabs ── */}
                {selectedRole !== "ADMIN" && (
                  <>
                    {/* Toggle tabs */}
                    <div className="bg-muted/50 grid grid-cols-2 gap-1 rounded-xl p-1">
                      <button
                        type="button"
                        className={`rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
                          staffMode === "login"
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                        onClick={() => {
                          setStaffMode("login");
                          setStaffEmail("");
                          setStaffPassword("");
                          setShowPassword(false);
                        }}
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        className={`rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
                          staffMode === "register"
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                        onClick={() => {
                          setStaffMode("register");
                          setRegStep("verify");
                          setStaffEmail("");
                          setStaffPassword("");
                          setRegFullName("");
                          setRegPhone("");
                          setRegPassword("");
                          setRegConfirmPassword("");
                          setRegVerifiedRole("");
                          setShowPassword(false);
                        }}
                      >
                        Register
                      </button>
                    </div>

                    {/* ═══ LOGIN TAB ═══ */}
                    {staffMode === "login" && (
                      <div className="space-y-4">
                        <Button
                          variant="outline"
                          className="h-11 w-full text-sm font-medium"
                          onClick={handleGoogleSignIn}
                        >
                          <GoogleIcon className="mr-2 size-4" />
                          Sign in with Google
                        </Button>

                        <div className="relative">
                          <div className="absolute inset-0 flex items-center">
                            <span className="bg-background w-full border-t" />
                          </div>
                          <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-background text-muted-foreground px-2">
                              or continue with email
                            </span>
                          </div>
                        </div>

                        <form onSubmit={handleStaffLogin} className="space-y-3">
                          <div className="relative">
                            <Mail className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                            <Input
                              type="email"
                              placeholder="Email address"
                              value={staffEmail}
                              onChange={(e) => setStaffEmail(e.target.value)}
                              required
                              className="h-11 pl-10"
                            />
                          </div>
                          <div className="relative">
                            <Lock className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                            <Input
                              type={showPassword ? "text" : "password"}
                              placeholder="Password"
                              value={staffPassword}
                              onChange={(e) => setStaffPassword(e.target.value)}
                              required
                              className="h-11 pl-10 pr-10"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="text-muted-foreground hover:text-foreground absolute right-3 top-1/2 -translate-y-1/2"
                            >
                              {showPassword ? (
                                <EyeOff className="size-4" />
                              ) : (
                                <Eye className="size-4" />
                              )}
                            </button>
                          </div>
                          <Button
                            type="submit"
                            className="h-11 w-full"
                            disabled={staffLoading}
                          >
                            {staffLoading ? (
                              "Signing in..."
                            ) : (
                              <>
                                Sign In
                                <ArrowRight className="ml-2 size-4" />
                              </>
                            )}
                          </Button>
                        </form>
                      </div>
                    )}

                    {/* ═══ REGISTER TAB ═══ */}
                    {staffMode === "register" && regStep === "verify" && (
                      <div className="space-y-3">
                        <p className="text-muted-foreground text-sm">
                          Verify ownership of the Google email assigned by your
                          administrator to set your password.
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-11 w-full text-sm font-medium"
                          onClick={handleGoogleSignIn}
                        >
                          <GoogleIcon className="mr-2 size-4" />
                          Verify with Google
                        </Button>
                        <div className="relative">
                          <div className="absolute inset-0 flex items-center">
                            <span className="bg-background w-full border-t" />
                          </div>
                          <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-background text-muted-foreground px-2">
                              or if already verified
                            </span>
                          </div>
                        </div>
                        <div className="relative">
                          <Mail className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                          <Input
                            type="email"
                            placeholder="Administrator-assigned email"
                            value={staffEmail}
                            onChange={(e) => setStaffEmail(e.target.value)}
                            className="h-11 pl-10"
                          />
                        </div>
                        <Button
                          className="h-11 w-full"
                          onClick={handleVerifyEmail}
                          disabled={staffLoading || !staffEmail.trim()}
                        >
                          {staffLoading ? (
                            "Verifying..."
                          ) : (
                            <>
                              Continue
                              <ChevronRight className="ml-2 size-4" />
                            </>
                          )}
                        </Button>
                      </div>
                    )}

                    {staffMode === "register" && regStep === "form" && (
                      <form
                        onSubmit={handleStaffRegister}
                        className="space-y-3"
                      >
                        <div className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2">
                          <Badge variant="secondary" className="text-xs">
                            {regVerifiedRole}
                          </Badge>
                          <span className="text-muted-foreground truncate text-xs">
                            {staffEmail}
                          </span>
                        </div>
                        <div className="relative">
                          <User className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                          <Input
                            placeholder="Full Name"
                            value={regFullName}
                            onChange={(e) => setRegFullName(e.target.value)}
                            required
                            className="h-11 pl-10"
                          />
                        </div>
                        <div className="relative">
                          <Phone className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                          <Input
                            type="tel"
                            placeholder="Phone Number"
                            value={regPhone}
                            onChange={(e) => setRegPhone(e.target.value)}
                            required
                            className="h-11 pl-10"
                          />
                        </div>
                        <div className="relative">
                          <Lock className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="Password (min 6 characters)"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            required
                            minLength={6}
                            className="h-11 pl-10 pr-10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="text-muted-foreground hover:text-foreground absolute right-3 top-1/2 -translate-y-1/2"
                          >
                            {showPassword ? (
                              <EyeOff className="size-4" />
                            ) : (
                              <Eye className="size-4" />
                            )}
                          </button>
                        </div>
                        <div className="relative">
                          <KeyRound className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="Confirm Password"
                            value={regConfirmPassword}
                            onChange={(e) =>
                              setRegConfirmPassword(e.target.value)
                            }
                            required
                            className="h-11 pl-10"
                          />
                        </div>
                        <Button
                          type="submit"
                          className="h-11 w-full"
                          disabled={staffLoading}
                        >
                          {staffLoading ? (
                            "Registering..."
                          ) : (
                            <>
                              Complete Registration
                              <ArrowRight className="ml-2 size-4" />
                            </>
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          className="w-full text-xs"
                          onClick={() => {
                            setRegStep("verify");
                            setStaffEmail("");
                            setRegFullName("");
                            setRegVerifiedRole("");
                          }}
                        >
                          Use a different email
                        </Button>
                      </form>
                    )}
                  </>
                )}
              </div>
            )}

          {/* ─── Student: ID + Password ─── */}
          {selectedRole === "STUDENT" && (
            <form onSubmit={handleStudentLogin} className="space-y-3">
              <Input
                placeholder="School Code / Slug (optional if ID is unique)"
                value={schoolSlug}
                onChange={(e) => setSchoolSlug(e.target.value)}
                className="h-11"
              />
              <div className="relative">
                <GraduationCap className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                <Input
                  placeholder="Student ID (e.g. STU-2025-0001)"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  required
                  className="h-11 pl-10"
                />
              </div>
              <div className="relative">
                <Lock className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  value={studentPassword}
                  onChange={(e) => setStudentPassword(e.target.value)}
                  required
                  className="h-11 pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-muted-foreground hover:text-foreground absolute right-3 top-1/2 -translate-y-1/2"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
              <Button
                type="submit"
                className="h-11 w-full"
                disabled={studentLoading}
              >
                {studentLoading ? (
                  "Signing in..."
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="ml-2 size-4" />
                  </>
                )}
              </Button>
              <p className="text-muted-foreground text-center text-xs">
                Initial password is your Student ID Number. You will be asked to
                change it on first login.
              </p>
            </form>
          )}

          {/* ─── Parent: OTP Flow ─── */}
          {selectedRole === "PARENT" && parentStep === "phone" && (
            <form onSubmit={handleRequestOtp} className="space-y-3">
              <p className="text-muted-foreground text-sm">
                Enter the phone number registered as a guardian for your
                student(s).
              </p>
              <div className="relative">
                <Phone className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                <Input
                  type="tel"
                  placeholder="01XXXXXXXXX"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  required
                  minLength={11}
                  className="h-11 pl-10"
                />
              </div>
              <Button
                type="submit"
                className="h-11 w-full"
                disabled={parentLoading || parentPhone.length < 11}
              >
                {parentLoading ? (
                  "Sending OTP..."
                ) : (
                  <>
                    Send OTP
                    <ArrowRight className="ml-2 size-4" />
                  </>
                )}
              </Button>
            </form>
          )}

          {selectedRole === "PARENT" && parentStep === "otp" && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="text-center">
                <p className="text-muted-foreground text-sm">
                  We sent a code to
                </p>
                <p className="font-semibold">{parentPhone}</p>
              </div>
              <div className="relative">
                <KeyRound className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                <Input
                  type="text"
                  placeholder="Enter 6-digit code"
                  maxLength={6}
                  value={parentOtp}
                  onChange={(e) =>
                    setParentOtp(e.target.value.replace(/\D/g, ""))
                  }
                  required
                  className="h-11 pl-10 text-center font-mono text-lg tracking-[0.5em]"
                />
              </div>
              <Button
                type="submit"
                className="h-11 w-full"
                disabled={parentLoading || parentOtp.length !== 6}
              >
                {parentLoading ? (
                  "Verifying..."
                ) : (
                  <>
                    Verify Code
                    <ArrowRight className="ml-2 size-4" />
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => {
                  setParentStep("phone");
                  setParentOtp("");
                }}
              >
                Change phone number
              </Button>
            </form>
          )}

          {selectedRole === "PARENT" && parentStep === "results" && (
            <div className="space-y-3">
              <p className="text-sm font-medium">Your students:</p>
              {parentStudents.length === 0 ? (
                <p className="text-muted-foreground py-6 text-center text-sm">
                  No students found for this phone number.
                </p>
              ) : (
                <div className="space-y-2">
                  {parentStudents.map((s) => (
                    <div
                      key={s.id}
                      className="hover:bg-muted/50 flex items-center justify-between rounded-xl border px-4 py-3 transition-colors"
                    >
                      <div>
                        <p className="text-sm font-medium">{s.fullName}</p>
                        <p className="text-muted-foreground text-xs">
                          {s.className} — {s.sectionName} | ID:{" "}
                          {s.studentIdNumber}
                        </p>
                      </div>
                      <Badge variant="secondary">
                        Class of {s.admissionYear}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setParentStep("phone");
                  setParentOtp("");
                  setParentPhone("");
                  setParentStudents([]);
                }}
              >
                Verify another number
              </Button>
            </div>
          )}

          {/* No role selected placeholder */}
          {!selectedRole && (
            <div className="text-muted-foreground py-12 text-center text-sm">
              Choose a role above to continue
            </div>
          )}


        </div>
      </div>

      {/* ─── Admin EIIN Modal ─── */}
      <Dialog open={showEiinModal} onOpenChange={setShowEiinModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {eiinMode === "register" ? "Register with EIIN" : "Verify EIIN"}
            </DialogTitle>
            <DialogDescription>
              {eiinMode === "register" ? (
                <>
                  Your Google account (<strong>{googleAuthEmail}</strong>) will
                  be paired with your school&apos;s EIIN number. This pairing
                  is permanent — you will need both your Google account and EIIN
                  for every future login.
                </>
              ) : (
                <>
                  Welcome back! Enter the EIIN number paired with your Google
                  account (<strong>{googleAuthEmail}</strong>) to sign in.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="relative">
            <KeyRound className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <Input
              placeholder="School EIIN Number"
              value={eiin}
              onChange={(e) => setEiin(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleEiinSubmit();
              }}
              className="pl-10"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowEiinModal(false);
                setEiin("");
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleEiinSubmit} disabled={eiinLoading || !eiin}>
              {eiinLoading
                ? "Verifying..."
                : eiinMode === "register"
                  ? "Register"
                  : "Sign In"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Forced Password Change Dialog ─── */}
      <Dialog open={mustChangePassword} onOpenChange={() => {}}>
        <DialogContent
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Change Your Password</DialogTitle>
            <DialogDescription>
              Your initial password is your Student ID Number. You must set a
              new password before continuing. This step cannot be skipped.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePasswordChange} className="space-y-3">
            <div className="relative">
              <Lock className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="New password (min 6 characters)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
                className="pl-10"
              />
            </div>
            <div className="relative">
              <KeyRound className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="pl-10"
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full text-xs"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? (
                <>
                  <EyeOff className="mr-1 size-3" /> Hide passwords
                </>
              ) : (
                <>
                  <Eye className="mr-1 size-3" /> Show passwords
                </>
              )}
            </Button>
            <Button
              type="submit"
              className="h-11 w-full"
              disabled={changeLoading || !newPassword || !confirmPassword}
            >
              {changeLoading ? (
                "Updating..."
              ) : (
                <>
                  Set New Password
                  <ArrowRight className="ml-2 size-4" />
                </>
              )}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

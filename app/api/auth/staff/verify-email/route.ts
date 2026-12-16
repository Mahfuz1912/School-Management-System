import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifySupabaseBearerToken } from "@/lib/supabaseClient";
import { checkRateLimitDistributed, getClientIp } from "@/lib/utils";
import { z } from "zod";

// ──────────────────────────────────────────────────────────────
// POST /api/auth/staff/verify-email
//
// Step 1 of staff registration: verify that the authenticated
// Supabase user's email belongs to an unregistered Headteacher/Teacher.
// ──────────────────────────────────────────────────────────────

const bodySchema = z.object({
  email: z.string().email(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimitDistributed(`staff-verify-email:${ip}`, 20, 10 * 60 * 1000))) {
      return NextResponse.json(
        { error: "Too many verification attempts. Please try again shortly." },
        { status: 429 },
      );
    }

    const { user: verifiedUser, error: authError } =
      await verifySupabaseBearerToken(req);
    if (authError || !verifiedUser?.email) {
      return NextResponse.json(
        {
          error:
            "Please verify your email ownership first (Google Sign-In or Email OTP).",
        },
        { status: 401 },
      );
    }

    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 },
      );
    }

    const { email } = parsed.data;
    if (verifiedUser.email.toLowerCase() !== email.toLowerCase()) {
      return NextResponse.json(
        { error: "Verified account email does not match the submitted email." },
        { status: 403 },
      );
    }

    const user = await prisma.user.findFirst({
      where: { googleEmail: { equals: email, mode: "insensitive" } },
      select: {
        role: true,
        passwordHash: true,
        deletedAt: true,
        fullName: true,
        googleEmail: true,
      },
    });

    if (!user || user.deletedAt) {
      return NextResponse.json(
        {
          error:
            "No account found with this email. Contact your administrator.",
        },
        { status: 404 },
      );
    }

    if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Admin accounts cannot register via this page." },
        { status: 403 },
      );
    }

    if (user.passwordHash) {
      return NextResponse.json(
        {
          error:
            "This account is already registered. Please sign in with your password.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json({
      verified: true,
      email: user.googleEmail ?? email,
      role: user.role,
      fullName: user.fullName,
    });
  } catch (error) {
    console.error("Verify email error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

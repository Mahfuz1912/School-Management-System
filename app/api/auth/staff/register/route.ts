import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createSessionCookie,
  getDashboardPath,
  type SessionPayload,
} from "@/lib/auth";
import { verifySupabaseBearerToken } from "@/lib/supabaseClient";
import { isSchoolAccessible } from "@/lib/tenant";
import { checkRateLimitDistributed, getClientIp } from "@/lib/utils";
import bcrypt from "bcryptjs";
import { z } from "zod";

// ──────────────────────────────────────────────────────────────
// POST /api/auth/staff/register
//
// First-time staff registration (Headteacher / Teacher).
// Requires a verified Supabase session token matching the email
// so attackers cannot hijack unregistered staff accounts.
// ──────────────────────────────────────────────────────────────

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  fullName: z.string().trim().min(1, "Full name is required"),
  phone: z.string().trim().min(1, "Phone number is required"),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimitDistributed(`staff-register:${ip}`, 15, 10 * 60 * 1000))) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again shortly." },
        { status: 429 },
      );
    }

    const { user: verifiedUser, error: authError } =
      await verifySupabaseBearerToken(req);
    if (authError || !verifiedUser?.email) {
      return NextResponse.json(
        {
          error:
            "Email ownership verification is required before registering.",
        },
        { status: 401 },
      );
    }

    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const { email, password, fullName, phone } = parsed.data;
    if (verifiedUser.email.toLowerCase() !== email.toLowerCase()) {
      return NextResponse.json(
        { error: "Verified account email does not match the submitted email." },
        { status: 403 },
      );
    }

    const user = await prisma.user.findFirst({
      where: { googleEmail: { equals: email, mode: "insensitive" } },
      include: {
        school: {
          select: { id: true, slug: true, status: true, trialEndsAt: true },
        },
      },
    });

    if (!user || user.deletedAt) {
      return NextResponse.json(
        { error: "No account found with this email. Contact your administrator." },
        { status: 404 },
      );
    }

    if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Admin accounts cannot register via this route." },
        { status: 403 },
      );
    }

    if (!user.school) {
      return NextResponse.json(
        { error: "No school is associated with this account." },
        { status: 403 },
      );
    }
    const access = isSchoolAccessible(user.school);
    if (!access.ok) {
      return NextResponse.json({ error: access.reason }, { status: 403 });
    }

    if (user.passwordHash) {
      return NextResponse.json(
        { error: "This account is already registered. Please sign in." },
        { status: 409 },
      );
    }

    if (user.supabaseAuthId && user.supabaseAuthId !== verifiedUser.id) {
      return NextResponse.json(
        { error: "Account identity mismatch. Contact your administrator." },
        { status: 403 },
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        fullName,
        phone,
        mustChangePassword: false,
        supabaseAuthId: user.supabaseAuthId ?? verifiedUser.id,
      },
    });

    const session: SessionPayload = {
      userId: user.id,
      role: user.role,
      authType: "staff",
      schoolId: user.schoolId ?? null,
      schoolSlug: user.school?.slug ?? null,
    };
    await createSessionCookie(session);

    return NextResponse.json({
      success: true,
      redirect: getDashboardPath(user.role, session.schoolSlug),
    });
  } catch (error) {
    console.error("Staff register error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

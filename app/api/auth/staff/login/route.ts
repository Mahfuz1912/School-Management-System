import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createSessionCookie,
  getDashboardPath,
  type SessionPayload,
} from "@/lib/auth";
import { isSchoolAccessible } from "@/lib/tenant";
import { checkRateLimitDistributed, getClientIp } from "@/lib/utils";
import bcrypt from "bcryptjs";
import { z } from "zod";

// ──────────────────────────────────────────────────────────────
// POST /api/auth/staff/login
//
// Email + password login for SUPER_ADMIN, password-enabled ADMIN,
// HEADTEACHER, and TEACHER.
// ──────────────────────────────────────────────────────────────

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Password is required"),
  requiredRole: z.enum(["SUPER_ADMIN"]).optional(),
  schoolSlug: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimitDistributed(`staff-login:${ip}`, 25, 10 * 60 * 1000))) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a few minutes." },
        { status: 429 },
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

    const { email, password, requiredRole, schoolSlug } = parsed.data;
    const normalizedSlug = schoolSlug?.trim().toLowerCase() || undefined;

    const user = await prisma.user.findFirst({
      where: { googleEmail: { equals: email, mode: "insensitive" } },
      include: {
        school: {
          select: {
            id: true,
            slug: true,
            status: true,
            trialEndsAt: true,
            approvedAt: true,
            billingCycle: true,
          },
        },
      },
    });

    if (!user || user.deletedAt) {
      return NextResponse.json(
        { error: "No account found with this email." },
        { status: 404 },
      );
    }

    if (requiredRole && user.role !== requiredRole) {
      return NextResponse.json(
        { error: "Access denied. Super Admin account is required." },
        { status: 403 },
      );
    }

    if (user.role === "ADMIN" && !user.passwordHash) {
      return NextResponse.json(
        { error: "This Admin account uses Google sign-in." },
        { status: 403 },
      );
    }

    if (user.role !== "SUPER_ADMIN") {
      if (!user.school) {
        return NextResponse.json(
          { error: "No school linked to this account." },
          { status: 403 },
        );
      }
      if (normalizedSlug && user.school.slug !== normalizedSlug) {
        return NextResponse.json(
          { error: "This account is not linked to the selected school." },
          { status: 403 },
        );
      }
      const access = isSchoolAccessible(user.school);
      if (!access.ok) {
        return NextResponse.json({ error: access.reason }, { status: 403 });
      }
    }

    // No passwordHash (Headteacher/Teacher) → needs registration first
    if (!user.passwordHash) {
      return NextResponse.json(
        {
          needsRegistration: true,
          email: user.googleEmail,
          role: user.role,
        },
        { status: 200 },
      );
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Incorrect password." },
        { status: 401 },
      );
    }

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
    console.error("Staff login error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

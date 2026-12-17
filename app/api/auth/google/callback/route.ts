import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createSessionCookie,
  getDashboardPath,
  type SessionPayload,
} from "@/lib/auth";
import { verifySupabaseBearerToken } from "@/lib/supabaseClient";
import { isSchoolAccessible } from "@/lib/tenant";

// ──────────────────────────────────────────────────────────────
// POST /api/auth/google/callback
//
// Called by the client after Supabase Auth completes Google OAuth.
// Verifies the Supabase access token from the Authorization header.
// ──────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const { user: verifiedUser, error: authError } =
      await verifySupabaseBearerToken(req);
    if (authError || !verifiedUser?.email) {
      return NextResponse.json(
        { error: authError ?? "Authentication failed" },
        { status: 401 },
      );
    }

    let requiredRole: string | undefined;
    let schoolSlugParam: string | undefined;
    try {
      const body = await req.json();
      if (body && typeof body.requiredRole === "string") {
        requiredRole = body.requiredRole;
      }
      if (body && typeof body.schoolSlug === "string" && body.schoolSlug.trim()) {
        schoolSlugParam = body.schoolSlug.trim().toLowerCase();
      }
    } catch {
      // optional body
    }

    const email = verifiedUser.email;
    const supabaseAuthId = verifiedUser.id;

    const user = await prisma.user.findFirst({
      where: {
        googleEmail: { equals: email, mode: "insensitive" },
      },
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
        {
          error:
            "This email is not registered in the system. Please register your school or contact your administrator.",
        },
        { status: 403 },
      );
    }

    if (requiredRole && user.role !== requiredRole) {
      return NextResponse.json(
        { error: "Access denied. Super Admin account is required." },
        { status: 403 },
      );
    }

    if (user.supabaseAuthId && user.supabaseAuthId !== supabaseAuthId) {
      return NextResponse.json(
        { error: "Account identity mismatch. Please contact the administrator." },
        { status: 403 },
      );
    }

    let activeSchool = user.school;
    if (user.role !== "SUPER_ADMIN") {
      if (schoolSlugParam && activeSchool?.slug !== schoolSlugParam) {
        const ownedMatch =
          user.role === "ADMIN"
            ? await prisma.school.findFirst({
                where: { slug: schoolSlugParam, ownerUserId: user.id },
                select: {
            id: true,
            slug: true,
            status: true,
            trialEndsAt: true,
            approvedAt: true,
            billingCycle: true,
          },
              })
            : null;
        if (!ownedMatch) {
          return NextResponse.json(
            { error: "This account is not linked to the selected school." },
            { status: 403 },
          );
        }
        activeSchool = ownedMatch;
      }
      if (!activeSchool) {
        return NextResponse.json(
          { error: "No school linked to this account." },
          { status: 403 },
        );
      }
      const access = isSchoolAccessible(activeSchool);
      if (!access.ok) {
        return NextResponse.json({ error: access.reason }, { status: 403 });
      }
    }

    // Update supabaseAuthId if not yet set
    if (!user.supabaseAuthId) {
      await prisma.user.update({
        where: { id: user.id },
        data: { supabaseAuthId },
      });
    }

    // Headteacher/Teacher without passwordHash → needs first-time registration
    if (
      (user.role === "HEADTEACHER" || user.role === "TEACHER") &&
      !user.passwordHash
    ) {
      const targetEmail = user.googleEmail ?? email;
      return NextResponse.json({
        needsRegistration: true,
        email: targetEmail,
        role: user.role,
        redirect: `/register?email=${encodeURIComponent(targetEmail)}`,
      });
    }

    const session: SessionPayload = {
      userId: user.id,
      role: user.role,
      authType: "staff",
      schoolId: activeSchool?.id ?? user.schoolId ?? null,
      schoolSlug: activeSchool?.slug ?? null,
    };

    await createSessionCookie(session);

    return NextResponse.json({
      success: true,
      redirect: getDashboardPath(user.role, session.schoolSlug),
      requiresEiin: false,
    });
  } catch (error) {
    console.error("Google callback error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

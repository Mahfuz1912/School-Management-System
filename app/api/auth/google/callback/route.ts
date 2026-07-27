import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createSessionCookie,
  getDashboardPath,
  type SessionPayload,
} from "@/lib/auth";
import { z } from "zod";

// ──────────────────────────────────────────────────────────────
// POST /api/auth/google/callback
//
// Called by the client after Supabase Auth completes Google OAuth.
// The client sends the Supabase user email (extracted from the
// Supabase session).  This route:
//   1. Looks up the email in the User table.
//   2. If found + has passwordHash → creates session, logs in.
//   3. If found + no passwordHash → redirects to /register.
//   4. If not found → returns 403.
// ──────────────────────────────────────────────────────────────

const bodySchema = z.object({
  email: z.string().email(),
  supabaseAuthId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 },
      );
    }

    const { email, supabaseAuthId } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { googleEmail: email },
    });

    if (!user || user.deletedAt) {
      return NextResponse.json(
        {
          error:
            "This email is not registered in the system. Please contact the administrator.",
        },
        { status: 403 },
      );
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
      return NextResponse.json({
        needsRegistration: true,
        email: user.googleEmail,
        role: user.role,
        redirect: `/register?email=${encodeURIComponent(email)}`,
      });
    }

    const session: SessionPayload = {
      userId: user.id,
      role: user.role,
      authType: "staff",
    };

    await createSessionCookie(session);

    return NextResponse.json({
      success: true,
      redirect: getDashboardPath(user.role),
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

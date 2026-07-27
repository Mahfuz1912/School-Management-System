import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createSessionCookie,
  getDashboardPath,
  type SessionPayload,
} from "@/lib/auth";
import bcrypt from "bcryptjs";
import { z } from "zod";

// ──────────────────────────────────────────────────────────────
// POST /api/auth/staff/login
//
// Email + password login for Headteacher / Teacher.
// Only works if the staff member has completed registration
// (passwordHash exists). Returns needsRegistration if they
// haven't registered yet.
//
// Body: { email, password }
// ──────────────────────────────────────────────────────────────

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const { email, password } = parsed.data;

    // Find user by email
    const user = await prisma.user.findUnique({
      where: { googleEmail: email },
    });

    if (!user || user.deletedAt) {
      return NextResponse.json(
        { error: "No account found with this email." },
        { status: 404 },
      );
    }

    if (user.role === "ADMIN") {
      return NextResponse.json(
        { error: "Admin accounts use Google sign-in only." },
        { status: 403 },
      );
    }

    // No passwordHash → needs registration first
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

    // Verify password
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Incorrect password." },
        { status: 401 },
      );
    }

    // Create session
    const session: SessionPayload = {
      userId: user.id,
      role: user.role,
      authType: "staff",
    };
    await createSessionCookie(session);

    return NextResponse.json({
      success: true,
      redirect: getDashboardPath(user.role),
    });
  } catch (error) {
    console.error("Staff login error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

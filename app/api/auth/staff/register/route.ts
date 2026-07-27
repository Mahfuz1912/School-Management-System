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
// POST /api/auth/staff/register
//
// First-time staff registration (Headteacher / Teacher).
// The staff member's Google email is already in the User table
// (created by Admin). They come here via Google OAuth callback
// or the /register page to set their password + profile info.
//
// Body: { email, password, fullName, phone }
// ──────────────────────────────────────────────────────────────

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  fullName: z.string().min(1, "Full name is required"),
  phone: z.string().min(1, "Phone number is required"),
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

    const { email, password, fullName, phone } = parsed.data;

    // Find the user by Google email
    const user = await prisma.user.findUnique({
      where: { googleEmail: email },
    });

    if (!user || user.deletedAt) {
      return NextResponse.json(
        { error: "No account found with this email. Contact your administrator." },
        { status: 404 },
      );
    }

    if (user.role === "ADMIN") {
      return NextResponse.json(
        { error: "Admin accounts cannot register via this route." },
        { status: 403 },
      );
    }

    // Already registered
    if (user.passwordHash) {
      return NextResponse.json(
        { error: "This account is already registered. Please sign in." },
        { status: 409 },
      );
    }

    // Hash password and update user
    const passwordHash = await bcrypt.hash(password, 12);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        fullName,
        phone,
        mustChangePassword: false,
      },
    });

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
    console.error("Staff register error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

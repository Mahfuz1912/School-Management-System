import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { z } from "zod";

// ──────────────────────────────────────────────────────────────
// POST /api/auth/staff/verify-email
//
// Step 1 of staff registration: verify that the email belongs
// to a Headteacher/Teacher who hasn't registered yet.
//
// Body: { email }
// Returns: { verified, email, role, fullName } or error
// ──────────────────────────────────────────────────────────────

const bodySchema = z.object({
  email: z.string().email(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 },
      );
    }

    const { email } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { googleEmail: email },
      select: {
        role: true,
        passwordHash: true,
        deletedAt: true,
        fullName: true,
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

    if (user.role === "ADMIN") {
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
      email,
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

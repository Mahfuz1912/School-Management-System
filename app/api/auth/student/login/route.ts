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
// POST /api/auth/student/login
//
// Custom credential-based login: Student ID Number + password.
//
// Security features:
//   • Account lockout after 5 consecutive failed attempts
//     (30-minute lockout window).
//   • Rate limiting is handled at the middleware / edge level;
//     this route enforces the lockout check.
//   • Initial password = studentIdNumber; mustChangePassword
//     forces the user to set a new one before accessing anything.
// ──────────────────────────────────────────────────────────────

const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_DURATION_MS = 30 * 60 * 1000; // 30 minutes

const bodySchema = z.object({
  studentIdNumber: z.string().min(1, "Student ID is required"),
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

    const { studentIdNumber, password } = parsed.data;

    const student = await prisma.student.findUnique({
      where: { studentIdNumber },
    });

    if (!student || student.deletedAt) {
      return NextResponse.json(
        { error: "Invalid student ID or password" },
        { status: 401 },
      );
    }

    // Check lockout
    if (student.lockedUntil && student.lockedUntil > new Date()) {
      const remainingMs = student.lockedUntil.getTime() - Date.now();
      const remainingMin = Math.ceil(remainingMs / 60000);
      return NextResponse.json(
        {
          error: `Account is locked. Try again in ${remainingMin} minute(s).`,
          locked: true,
        },
        { status: 423 },
      );
    }

    // Verify password
    const passwordValid = await bcrypt.compare(password, student.passwordHash);
    if (!passwordValid) {
      const newAttempts = student.failedLoginAttempts + 1;
      const updateData: {
        failedLoginAttempts: number;
        lockedUntil?: Date;
      } = { failedLoginAttempts: newAttempts };

      if (newAttempts >= LOCKOUT_THRESHOLD) {
        updateData.lockedUntil = new Date(Date.now() + LOCKOUT_DURATION_MS);
      }

      await prisma.student.update({
        where: { id: student.id },
        data: updateData,
      });

      const remaining = LOCKOUT_THRESHOLD - newAttempts;
      const msg =
        remaining > 0
          ? `Invalid student ID or password. ${remaining} attempt(s) remaining before lockout.`
          : "Too many failed attempts. Account locked for 30 minutes.";

      return NextResponse.json({ error: msg }, { status: 401 });
    }

    // Successful login — reset failed attempts
    await prisma.student.update({
      where: { id: student.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });

    // If mustChangePassword, return a flag instead of a session
    if (student.mustChangePassword) {
      return NextResponse.json({
        success: true,
        mustChangePassword: true,
        studentId: student.id,
        studentIdNumber: student.studentIdNumber,
      });
    }

    // Create session
    const session: SessionPayload = {
      userId: student.id,
      role: "STUDENT",
      authType: "student",
    };
    await createSessionCookie(session);

    return NextResponse.json({
      success: true,
      redirect: getDashboardPath("STUDENT"),
    });
  } catch (error) {
    console.error("Student login error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

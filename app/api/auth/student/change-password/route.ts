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
// POST /api/auth/student/change-password
//
// Forced password change on first login.
//
// Flow:
//   1. Student logs in with ID + initial password (their ID number).
//   2. Client receives { mustChangePassword: true, studentId }.
//   3. Client shows the change-password form and calls this route.
//   4. This route verifies the OLD password, sets the new one,
//      flips mustChangePassword to false, and issues a session.
//
// The new password must be different from the student ID number.
// ──────────────────────────────────────────────────────────────

const bodySchema = z
  .object({
    studentId: z.string().min(1),
    studentIdNumber: z.string().min(1),
    oldPassword: z.string().min(1),
    newPassword: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string().min(1),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.studentIdNumber, {
    message: "New password cannot be the same as your Student ID",
    path: ["newPassword"],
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

    const { studentId, studentIdNumber, oldPassword, newPassword } =
      parsed.data;

    const student = await prisma.student.findFirst({
      where: {
        id: studentId,
        studentIdNumber,
        deletedAt: null,
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // Verify old password
    const valid = await bcrypt.compare(oldPassword, student.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 401 },
      );
    }

    // Hash new password and update
    const newHash = await bcrypt.hash(newPassword, 12);
    await prisma.student.update({
      where: { id: student.id },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
      },
    });

    // Issue session now that password has been changed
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
    console.error("Change password error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

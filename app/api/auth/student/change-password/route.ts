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
// POST /api/auth/student/change-password
//
// Forced password change on first login, with lockout protection
// matching /api/auth/student/login.
// ──────────────────────────────────────────────────────────────

const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_DURATION_MS = 30 * 60 * 1000;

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
    const ip = getClientIp(req);
    if (!(await checkRateLimitDistributed(`student-change-pw:${ip}`, 20, 10 * 60 * 1000))) {
      return NextResponse.json(
        { error: "Too many attempts. Please wait a few minutes." },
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

    const { studentId, studentIdNumber, oldPassword, newPassword } =
      parsed.data;

    const student = await prisma.student.findFirst({
      where: {
        id: studentId,
        studentIdNumber,
        deletedAt: null,
      },
      include: {
        school: { select: { slug: true, status: true, trialEndsAt: true } },
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const access = isSchoolAccessible(student.school);
    if (!access.ok) {
      return NextResponse.json({ error: access.reason }, { status: 403 });
    }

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

    // Verify old password
    const valid = await bcrypt.compare(oldPassword, student.passwordHash);
    if (!valid) {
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

      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 401 },
      );
    }

    // Hash new password, update, and reset failed attempts
    const newHash = await bcrypt.hash(newPassword, 12);
    await prisma.student.update({
      where: { id: student.id },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    const session: SessionPayload = {
      userId: student.id,
      role: "STUDENT",
      authType: "student",
      schoolId: student.schoolId,
      schoolSlug: student.school.slug,
    };
    await createSessionCookie(session);

    return NextResponse.json({
      success: true,
      redirect: getDashboardPath("STUDENT", student.school.slug),
    });
  } catch (error) {
    console.error("Change password error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

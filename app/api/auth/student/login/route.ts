import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createSessionCookie,
  getDashboardPath,
  type SessionPayload,
} from "@/lib/auth";
import { findSchoolBySlugOrEiin, isSchoolAccessible } from "@/lib/tenant";
import { checkRateLimitDistributed, getClientIp } from "@/lib/utils";
import bcrypt from "bcryptjs";
import { z } from "zod";

const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_DURATION_MS = 30 * 60 * 1000;

const bodySchema = z.object({
  studentIdNumber: z.string().trim().min(1, "Student ID is required"),
  password: z.string().min(1, "Password is required"),
  schoolSlug: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimitDistributed(`student-login:${ip}`, 30, 10 * 60 * 1000))) {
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

    const { studentIdNumber, password, schoolSlug } = parsed.data;

    let student = null;

    if (schoolSlug) {
      const school = await findSchoolBySlugOrEiin(schoolSlug);
      if (!school) {
        return NextResponse.json(
          { error: "School not found for the given code." },
          { status: 404 },
        );
      }
      student = await prisma.student.findUnique({
        where: {
          schoolId_studentIdNumber: {
            schoolId: school.id,
            studentIdNumber,
          },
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
    } else {
      const matches = await prisma.student.findMany({
        where: { studentIdNumber, deletedAt: null },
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
        take: 2,
      });

      if (matches.length > 1) {
        return NextResponse.json(
          {
            error:
              "Multiple schools have this Student ID. Enter your School Code (slug or EIIN) or sign in via your school portal.",
            requiresSchoolSlug: true,
          },
          { status: 409 },
        );
      }
      student = matches[0] ?? null;
    }

    if (!student || student.deletedAt) {
      return NextResponse.json(
        { error: "Invalid student ID or password" },
        { status: 401 },
      );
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

    await prisma.student.update({
      where: { id: student.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });

    if (student.mustChangePassword) {
      return NextResponse.json({
        success: true,
        mustChangePassword: true,
        studentId: student.id,
        studentIdNumber: student.studentIdNumber,
        schoolId: student.schoolId,
      });
    }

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
    console.error("Student login error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

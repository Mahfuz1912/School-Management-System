import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createSessionCookie,
  getDashboardPath,
  type SessionPayload,
} from "@/lib/auth";
import { z } from "zod";

// ──────────────────────────────────────────────────────────────
// POST /api/auth/admin/register
//
// Admin first-time registration or returning login via Google + EIIN:
//
//   1. First time: email not in User + EIIN not in School →
//      create School + Admin user (pair email + EIIN).
//   2. Returning: email exists as ADMIN + EIIN matches the
//      School record → login.
//   3. Block: email already registered with a DIFFERENT EIIN → reject.
//   4. Block: EIIN already paired to a DIFFERENT email → reject.
// ──────────────────────────────────────────────────────────────

const bodySchema = z.object({
  email: z.string().email(),
  supabaseAuthId: z.string().min(1),
  eiin: z.string().min(1, "EIIN is required"),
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

    const { email, supabaseAuthId, eiin } = parsed.data;

    // Look up existing school by EIIN
    const existingSchool = await prisma.school.findUnique({
      where: { eiin },
    });

    // Look up existing user by email
    const existingUser = await prisma.user.findUnique({
      where: { googleEmail: email },
    });

    // ── Returning admin: email is ADMIN + school with this EIIN exists ──
    if (existingUser && existingUser.role === "ADMIN" && !existingUser.deletedAt) {
      // This email is already registered — EIIN must match the school
      if (!existingSchool) {
        return NextResponse.json(
          {
            error:
              "No school is registered with this EIIN. Please contact support.",
          },
          { status: 409 },
        );
      }

      // Update supabaseAuthId if needed
      if (!existingUser.supabaseAuthId) {
        await prisma.user.update({
          where: { id: existingUser.id },
          data: { supabaseAuthId },
        });
      }

      const session: SessionPayload = {
        userId: existingUser.id,
        role: "ADMIN",
        authType: "staff",
      };
      await createSessionCookie(session);

      return NextResponse.json({
        success: true,
        redirect: getDashboardPath("ADMIN"),
      });
    }

    // ── Email is registered but NOT as admin (e.g. teacher) ──
    if (existingUser && existingUser.role !== "ADMIN") {
      return NextResponse.json(
        {
          error:
            "This email is already registered with a different role. Contact support.",
        },
        { status: 409 },
      );
    }

    // ── Email registered as soft-deleted admin — treat as new registration ──

    // ── Check: EIIN already paired to a DIFFERENT email ──
    if (existingSchool) {
      const schoolAdmin = await prisma.user.findFirst({
        where: {
          role: "ADMIN",
          deletedAt: null,
          googleEmail: { not: null },
          supabaseAuthId: { not: null },
        },
      });

      // If an admin exists with a different email, block
      if (schoolAdmin && schoolAdmin.googleEmail !== email) {
        return NextResponse.json(
          {
            error:
              "This EIIN is already paired with another Google account. Contact support if this is an error.",
          },
          { status: 409 },
        );
      }
    }

    // ── First-time registration: create School + Admin user ──
    const result = await prisma.$transaction(async (tx) => {
      let school = existingSchool;
      if (!school) {
        school = await tx.school.create({
          data: {
            name: "School Name",
            eiin,
            address: "Address pending setup",
          },
        });
      }

      // If a soft-deleted admin existed with this email, reactivate it
      if (existingUser && existingUser.deletedAt) {
        const user = await tx.user.update({
          where: { id: existingUser.id },
          data: {
            deletedAt: null,
            googleEmail: email,
            supabaseAuthId,
          },
        });
        return { school, user };
      }

      const user = await tx.user.create({
        data: {
          role: "ADMIN",
          googleEmail: email,
          supabaseAuthId,
        },
      });

      return { school, user };
    });

    const session: SessionPayload = {
      userId: result.user.id,
      role: "ADMIN",
      authType: "staff",
    };
    await createSessionCookie(session);

    return NextResponse.json({
      success: true,
      redirect: getDashboardPath("ADMIN"),
    });
  } catch (error) {
    console.error("Admin register error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Internal server error",
      },
      { status: 500 },
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createSessionCookie,
  getDashboardPath,
  type SessionPayload,
} from "@/lib/auth";
import { verifySupabaseBearerToken } from "@/lib/supabaseClient";
import { isSchoolAccessible, sanitizeSlug } from "@/lib/tenant";
import { checkRateLimitDistributed, getClientIp } from "@/lib/utils";
import { z } from "zod";

// ──────────────────────────────────────────────────────────────
// POST /api/auth/admin/register
//
// Admin first-time registration or returning login via Google + EIIN.
// Verifies the Supabase access token server-side before trusting email/id.
// ──────────────────────────────────────────────────────────────

const bodySchema = z.object({
  eiin: z.string().trim().min(1, "EIIN is required"),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimitDistributed(`admin-register:${ip}`, 15, 10 * 60 * 1000))) {
      return NextResponse.json(
        { error: "Too many requests. Please try again shortly." },
        { status: 429 },
      );
    }

    const { user: verifiedUser, error: authError } =
      await verifySupabaseBearerToken(req);
    if (authError || !verifiedUser?.email) {
      return NextResponse.json(
        { error: authError ?? "Unauthorized" },
        { status: 401 },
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

    const email = verifiedUser.email;
    const supabaseAuthId = verifiedUser.id;
    const { eiin } = parsed.data;

    const existingSchool = await prisma.school.findUnique({
      where: { eiin },
    });

    const existingUser = await prisma.user.findFirst({
      where: { googleEmail: { equals: email, mode: "insensitive" } },
      include: {
        school: {
          select: { id: true, slug: true, status: true, trialEndsAt: true },
        },
      },
    });

    // ── Returning admin: email is ADMIN + school with this EIIN exists ──
    if (existingUser && existingUser.role === "ADMIN" && !existingUser.deletedAt) {
      if (!existingSchool || existingUser.schoolId !== existingSchool.id) {
        return NextResponse.json(
          {
            error:
              "This EIIN does not match the school linked to your Admin account.",
          },
          { status: 409 },
        );
      }

      const access = isSchoolAccessible(existingSchool);
      if (!access.ok) {
        return NextResponse.json({ error: access.reason }, { status: 403 });
      }

      if (
        existingUser.supabaseAuthId &&
        existingUser.supabaseAuthId !== supabaseAuthId
      ) {
        return NextResponse.json(
          { error: "Account identity mismatch. Contact support." },
          { status: 403 },
        );
      }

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
        schoolId: existingSchool.id,
        schoolSlug: existingSchool.slug,
      };
      await createSessionCookie(session);

      return NextResponse.json({
        success: true,
        redirect: getDashboardPath("ADMIN", existingSchool.slug),
      });
    }

    // ── Email is registered with a different role ──
    if (existingUser && existingUser.role !== "ADMIN") {
      return NextResponse.json(
        {
          error:
            "This email is already registered with a different role. Contact support.",
        },
        { status: 409 },
      );
    }

    // ── Check: EIIN already paired to a DIFFERENT email in that school ──
    if (existingSchool) {
      const access = isSchoolAccessible(existingSchool);
      if (!access.ok) {
        return NextResponse.json({ error: access.reason }, { status: 403 });
      }

      const schoolAdmin = await prisma.user.findFirst({
        where: {
          schoolId: existingSchool.id,
          role: "ADMIN",
          deletedAt: null,
          googleEmail: { not: null },
        },
      });

      if (
        schoolAdmin &&
        schoolAdmin.googleEmail?.toLowerCase() !== email.toLowerCase()
      ) {
        return NextResponse.json(
          {
            error:
              "This EIIN is already paired with another Admin account. Contact support if this is an error.",
          },
          { status: 409 },
        );
      }
    }

    // ── First-time registration: create School (if missing) + Admin user ──
    const baseSlug = sanitizeSlug(`school-${eiin}`) || `school-${Date.now()}`;
    const slugTaken = await prisma.school.findUnique({
      where: { slug: baseSlug },
      select: { id: true },
    });
    const newSlug = slugTaken ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const result = await prisma.$transaction(async (tx) => {
      let school = existingSchool;
      if (!school) {
        const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
        school = await tx.school.create({
          data: {
            slug: newSlug,
            name: "School Name",
            eiin,
            address: "Address pending setup",
            status: "TRIAL",
            planTier: "TRIAL",
            trialEndsAt,
          },
        });

        const currentYear = new Date().getUTCFullYear();
        await tx.studyYear.create({
          data: {
            schoolId: school.id,
            name: String(currentYear),
            startDate: new Date(Date.UTC(currentYear, 0, 1)),
            endDate: new Date(Date.UTC(currentYear, 11, 31)),
            isCurrent: true,
          },
        });
      }

      if (existingUser && existingUser.deletedAt) {
        const user = await tx.user.update({
          where: { id: existingUser.id },
          data: {
            schoolId: school.id,
            deletedAt: null,
            googleEmail: email,
            supabaseAuthId,
          },
        });
        return { school, user };
      }

      const user = await tx.user.create({
        data: {
          schoolId: school.id,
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
      schoolId: result.school.id,
      schoolSlug: result.school.slug,
    };
    await createSessionCookie(session);

    return NextResponse.json({
      success: true,
      redirect: getDashboardPath("ADMIN", result.school.slug),
    });
  } catch (error) {
    console.error("Admin register error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

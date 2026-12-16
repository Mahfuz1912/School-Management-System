import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { createSessionCookie, getSession, type SessionPayload } from "@/lib/auth";
import { verifySupabaseBearerToken } from "@/lib/supabaseClient";
import { checkRateLimitDistributed } from "@/lib/utils";

const buyerAuthSchema = z.object({
  mode: z.enum(["register", "login", "google"]),
  fullName: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().optional(),
  password: z.string().min(6).optional(),
});

export async function GET() {
  try {
    const session = await getSession();
    if (!session || session.authType !== "staff") {
      return NextResponse.json({
        authenticated: false,
        user: null,
        school: null,
      });
    }

    const user = await prisma.user.findFirst({
      where: { id: session.userId, deletedAt: null },
      select: {
        id: true,
        fullName: true,
        googleEmail: true,
        role: true,
        school: {
          select: {
            id: true,
            slug: true,
            name: true,
            eiin: true,
            status: true,
            planTier: true,
            requestedPlan: true,
            billingCycle: true,
            monthlyPrice: true,
            trialEndsAt: true,
            createdAt: true,
          },
        },
      },
    });

    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({
        authenticated: false,
        user: null,
        school: null,
      });
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.googleEmail,
        role: user.role,
      },
      school: user.school,
    });
  } catch (error) {
    console.error("GET /api/saas/buyer-auth:", error);
    return NextResponse.json(
      { authenticated: false, user: null, school: null },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    if (!(await checkRateLimitDistributed(`buyer-auth:${ip}`, 20, 10 * 60 * 1000))) {
      return NextResponse.json(
        { error: "Too many authentication attempts. Please wait a few minutes." },
        { status: 429 },
      );
    }

    const body = await request.json();
    const parsed = buyerAuthSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const { mode, fullName, email, password } = parsed.data;

    if (mode === "google") {
      const { user: verifiedUser, error: authErr } =
        await verifySupabaseBearerToken(request);
      if (authErr || !verifiedUser?.email) {
        return NextResponse.json(
          { error: authErr ?? "Google verification required" },
          { status: 401 },
        );
      }

      let user = await prisma.user.findFirst({
        where: {
          googleEmail: { equals: verifiedUser.email, mode: "insensitive" },
        },
        include: { school: true },
      });

      if (user && user.deletedAt) {
        return NextResponse.json(
          { error: "This account is deactivated." },
          { status: 403 },
        );
      }

      if (user && user.role !== "ADMIN") {
        return NextResponse.json(
          {
            error: `The email ${verifiedUser.email} is already registered as ${user.role}. Please sign in with a different Google account or create a buyer account with Email & Password.`,
          },
          { status: 409 },
        );
      }

      if (!user) {
        const nameFromMeta =
          (verifiedUser.user_metadata?.full_name as string | undefined) ||
          fullName ||
          verifiedUser.email.split("@")[0];
        user = await prisma.user.create({
          data: {
            schoolId: null,
            role: "ADMIN",
            googleEmail: verifiedUser.email,
            supabaseAuthId: verifiedUser.id,
            fullName: nameFromMeta,
          },
          include: { school: true },
        });
      }

      const session: SessionPayload = {
        userId: user.id,
        role: user.role,
        authType: "staff",
        schoolId: user.schoolId ?? null,
        schoolSlug: user.school?.slug ?? null,
      };
      await createSessionCookie(session);

      return NextResponse.json({
        authenticated: true,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.googleEmail,
          role: user.role,
        },
        school: user.school,
      });
    }

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 },
      );
    }

    if (mode === "register") {
      if (!fullName || fullName.trim().length < 2) {
        return NextResponse.json(
          { error: "Full name is required" },
          { status: 400 },
        );
      }

      const existing = await prisma.user.findFirst({
        where: { googleEmail: { equals: email, mode: "insensitive" } },
        select: { id: true },
      });
      if (existing) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in." },
          { status: 409 },
        );
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const user = await prisma.user.create({
        data: {
          schoolId: null,
          role: "ADMIN",
          googleEmail: email.toLowerCase(),
          fullName: fullName.trim(),
          passwordHash,
        },
      });

      const session: SessionPayload = {
        userId: user.id,
        role: "ADMIN",
        authType: "staff",
        schoolId: null,
        schoolSlug: null,
      };
      await createSessionCookie(session);

      return NextResponse.json(
        {
          authenticated: true,
          user: {
            id: user.id,
            fullName: user.fullName,
            email: user.googleEmail,
            role: user.role,
          },
          school: null,
        },
        { status: 201 },
      );
    }

    // mode === "login"
    const user = await prisma.user.findFirst({
      where: { googleEmail: { equals: email, mode: "insensitive" } },
      include: { school: true },
    });

    if (!user || user.deletedAt) {
      return NextResponse.json(
        { error: "No account found with this email." },
        { status: 404 },
      );
    }

    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Please use a School Admin / Buyer account." },
        { status: 403 },
      );
    }

    if (!user.passwordHash) {
      return NextResponse.json(
        { error: "This account uses Google Sign-In." },
        { status: 400 },
      );
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Incorrect password." },
        { status: 401 },
      );
    }

    const session: SessionPayload = {
      userId: user.id,
      role: user.role,
      authType: "staff",
      schoolId: user.schoolId ?? null,
      schoolSlug: user.school?.slug ?? null,
    };
    await createSessionCookie(session);

    return NextResponse.json({
      authenticated: true,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.googleEmail,
        role: user.role,
      },
      school: user.school,
    });
  } catch (error) {
    console.error("POST /api/saas/buyer-auth:", error);
    return NextResponse.json(
      { error: "Authentication failed" },
      { status: 500 },
    );
  }
}

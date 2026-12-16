import { NextRequest, NextResponse } from "next/server";
import {
  createSessionCookie,
  getDashboardPath,
  type SessionPayload,
} from "@/lib/auth";
import { verifySupabaseBearerToken } from "@/lib/supabaseClient";
import { findSchoolBySlugOrEiin, isSchoolAccessible } from "@/lib/tenant";

export async function POST(req: NextRequest) {
  try {
    const { user, error } = await verifySupabaseBearerToken(req);
    if (error || !user?.phone) {
      return NextResponse.json(
        { error: error ?? "Phone verification required" },
        { status: 401 },
      );
    }

    let schoolId: string | null = null;
    let schoolSlug: string | null = null;

    try {
      const body = await req.json();
      if (body && typeof body.schoolSlug === "string" && body.schoolSlug.trim()) {
        const school = await findSchoolBySlugOrEiin(body.schoolSlug);
        if (!school) {
          return NextResponse.json(
            { error: "School not found" },
            { status: 404 },
          );
        }
        const access = isSchoolAccessible(school);
        if (!access.ok) {
          return NextResponse.json({ error: access.reason }, { status: 403 });
        }
        schoolId = school.id;
        schoolSlug = school.slug;
      }
    } catch {
      // Empty body allowed when signing in from global /login
    }

    const session: SessionPayload = {
      userId: user.phone,
      role: "PARENT",
      authType: "parent",
      schoolId,
      schoolSlug,
    };
    await createSessionCookie(session);

    return NextResponse.json({
      success: true,
      redirect: getDashboardPath("PARENT", schoolSlug),
    });
  } catch (err) {
    console.error("POST /api/auth/parent/login:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifySupabaseBearerToken } from "@/lib/supabaseClient";
import { checkRateLimitDistributed, getClientIp } from "@/lib/utils";

// POST /api/auth/admin/check-email
// Returns whether the verified Google user's email is already registered as ADMIN or SUPER_ADMIN.
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimitDistributed(`admin-check-email:${ip}`, 30, 10 * 60 * 1000))) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a few minutes." },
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

    const user = await prisma.user.findFirst({
      where: { googleEmail: { equals: verifiedUser.email, mode: "insensitive" } },
      select: { role: true, deletedAt: true },
    });

    const isSuperAdmin =
      user !== null && user.role === "SUPER_ADMIN" && user.deletedAt === null;
    const registered =
      user !== null &&
      (user.role === "ADMIN" || user.role === "SUPER_ADMIN") &&
      user.deletedAt === null;

    return NextResponse.json({ registered, isSuperAdmin });
  } catch {
    return NextResponse.json({ registered: false, isSuperAdmin: false });
  }
}

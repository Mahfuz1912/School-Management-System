import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isSchoolAccessible } from "@/lib/tenant-utils";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: true });
  }

  // Super Admin and Parent routes are exempt from school package expiration blocks
  if (
    session.role === "SUPER_ADMIN" ||
    session.role === "PARENT" ||
    !session.schoolId
  ) {
    return NextResponse.json({ ok: true });
  }

  const school = await prisma.school.findUnique({
    where: { id: session.schoolId },
    select: {
      name: true,
      slug: true,
      status: true,
      trialEndsAt: true,
      approvedAt: true,
      billingCycle: true,
    },
  });

  if (!school) {
    return NextResponse.json({ ok: true });
  }

  const access = isSchoolAccessible(school);
  if (!access.ok) {
    return NextResponse.json({
      ok: false,
      expired: Boolean(access.expired),
      schoolName: school.name,
      slug: school.slug,
      reason: access.reason,
    });
  }

  return NextResponse.json({ ok: true });
}

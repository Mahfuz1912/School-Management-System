import { NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";
import type { SessionPayload } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isSchoolAccessible } from "@/lib/tenant-utils";

export {
  sanitizeSlug,
  isReservedSlug,
  isSchoolAccessible,
  checkTenantQuota,
} from "@/lib/tenant-utils";

export type ActiveStaffSessionResult =
  | { ok: true; session: SessionPayload; schoolId: string }
  | { ok: false; response: NextResponse };

export type ActiveStudentSessionResult =
  | { ok: true; session: SessionPayload; schoolId: string }
  | { ok: false; response: NextResponse };

/**
 * Verifies role, non-deleted staff user in DB, and active/accessible tenant school
 * so deleted staff or suspended/expired schools lose API access immediately.
 */
export async function requireActiveStaffSession(
  session: SessionPayload | null,
  allowedRoles: readonly Exclude<UserRole, "SUPER_ADMIN">[],
): Promise<ActiveStaffSessionResult> {
  if (
    !session ||
    !session.schoolId ||
    !(allowedRoles as readonly string[]).includes(session.role)
  ) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const staffRole = session.role as Exclude<UserRole, "SUPER_ADMIN">;

  const user = await prisma.user.findFirst({
    where: {
      id: session.userId,
      schoolId: session.schoolId,
      role: staffRole,
      deletedAt: null,
    },
    select: {
      id: true,
      school: {
        select: {
          id: true,
          status: true,
          trialEndsAt: true,
          approvedAt: true,
          billingCycle: true,
        },
      },
    },
  });

  if (!user || !user.school) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const access = isSchoolAccessible(user.school);
  if (!access.ok) {
    return {
      ok: false,
      response: NextResponse.json({ error: access.reason }, { status: 403 }),
    };
  }

  return { ok: true, session, schoolId: user.school.id };
}

/**
 * Verifies active non-deleted student session and accessible tenant school in DB.
 */
export async function requireActiveStudentSession(
  session: SessionPayload | null,
): Promise<ActiveStudentSessionResult> {
  if (!session || session.role !== "STUDENT" || !session.schoolId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const student = await prisma.student.findFirst({
    where: {
      id: session.userId,
      schoolId: session.schoolId,
      deletedAt: null,
    },
    select: {
      id: true,
      school: {
        select: {
          id: true,
          status: true,
          trialEndsAt: true,
          approvedAt: true,
          billingCycle: true,
        },
      },
    },
  });

  if (!student || !student.school) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const access = isSchoolAccessible(student.school);
  if (!access.ok) {
    return {
      ok: false,
      response: NextResponse.json({ error: access.reason }, { status: 403 }),
    };
  }

  return { ok: true, session, schoolId: student.school.id };
}

/**
 * Validates that a session belongs to a tenant school (not SUPER_ADMIN without tenant)
 * and optionally verifies the school's active/trial status in DB.
 */
export async function requireTenantSchool(
  session: SessionPayload | null,
  options: { checkStatus?: boolean } = {},
) {
  if (!session?.schoolId) {
    return null;
  }

  if (!options.checkStatus) {
    return { schoolId: session.schoolId, school: null };
  }

  const school = await prisma.school.findUnique({
    where: { id: session.schoolId },
    select: {
      id: true,
      slug: true,
      name: true,
      status: true,
      planTier: true,
      maxStudents: true,
      maxTeachers: true,
      trialEndsAt: true,
    },
  });

  if (!school) return null;

  const access = isSchoolAccessible(school);
  if (!access.ok) {
    return { schoolId: school.id, school, blockedReason: access.reason };
  }

  return { schoolId: school.id, school, blockedReason: null };
}

/**
 * Resolves a public school record by slug or EIIN for unauthenticated portals (/s/[slug], login, result-lookup).
 */
export async function findSchoolBySlugOrEiin(slugOrEiin: string) {
  const cleaned = slugOrEiin.trim();
  if (!cleaned) return null;

  return prisma.school.findFirst({
    where: {
      OR: [{ slug: cleaned.toLowerCase() }, { eiin: cleaned }],
    },
  });
}

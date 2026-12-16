import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { UserRole } from "@prisma/client";

// ──────────────────────────────────────────────────────────────
// Session management — signed JWT stored in an httpOnly cookie.
//
// • Staff sessions (ADMIN / HEADTEACHER / TEACHER) are created
//   after a successful Google OAuth sign-in + role verification.
// • Student sessions are created after ID-number + password login.
// • The cookie is named `session` and is readable by the
//   middleware for role-based route protection.
// ──────────────────────────────────────────────────────────────

const SESSION_COOKIE = "session";
const SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours

export interface SessionPayload {
  userId: string;
  role: UserRole | "STUDENT" | "PARENT";
  authType: "staff" | "student" | "parent";
  schoolId: string | null;
  schoolSlug?: string | null;
}

function getSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET env var is not set");
  return new TextEncoder().encode(secret);
}

export async function createSessionCookie(payload: SessionPayload) {
  const token = await new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getSecret());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });

  return token;
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecret());
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function deleteSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

/**
 * Read the session from a raw cookie header string (used in
 * middleware where `cookies()` is not available).
 */
export async function getSessionFromHeader(
  cookieHeader: string | null,
): Promise<SessionPayload | null> {
  if (!cookieHeader) return null;
  const match = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  if (!match) return null;

  const token = match.split("=").slice(1).join("=");
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export function getDashboardPath(
  role: UserRole | "STUDENT" | "PARENT",
  schoolSlug?: string | null,
): string {
  const prefix = schoolSlug ? `/${schoolSlug.toLowerCase()}` : "";
  switch (role) {
    case "SUPER_ADMIN":
      return "/super-admin/dashboard";
    case "ADMIN":
      return `${prefix}/admin/dashboard`;
    case "HEADTEACHER":
      return `${prefix}/headteacher/dashboard`;
    case "TEACHER":
      return `${prefix}/teacher/dashboard`;
    case "STUDENT":
      return `${prefix}/student/dashboard`;
    case "PARENT":
      return `${prefix}/parent/dashboard`;
  }
}

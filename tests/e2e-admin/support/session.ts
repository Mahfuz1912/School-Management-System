// tests/e2e-admin/support/session.ts
// Creates session cookies using jose, matching lib/auth.ts exactly.
// Does NOT import from app code (avoids next/headers).

import { SignJWT } from "jose";
import { getEnvVar } from "./env";

const SESSION_COOKIE = "session";
const SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours

type Role = "ADMIN" | "HEADTEACHER" | "TEACHER" | "STUDENT" | "PARENT";

function getSecret(): Uint8Array {
  const secret = getEnvVar("SESSION_SECRET");
  return new TextEncoder().encode(secret);
}

interface SessionPayload {
  userId: string;
  role: Role;
  authType: "staff" | "student" | "parent";
  schoolId: string | null;
  schoolSlug?: string | null;
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return await new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getSecret());
}

export async function writeAuthState(
  userId: string,
  schoolId: string | null,
  schoolSlug: string | null,
  outputPath: string,
  role: Role = "ADMIN",
) {
  const authType = role === "STUDENT" ? "student" : role === "PARENT" ? "parent" : "staff";
  const token = await signSession({
    userId,
    role,
    authType,
    schoolId,
    schoolSlug,
  });

  // Playwright storage state format
  const state = {
    cookies: [
      {
        name: "session",
        value: token,
        domain: "localhost",
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
        secure: false,
        expires: Math.floor(Date.now() / 1000) + 60 * 60 * 24,
      },
    ],
    origins: [
      {
        origin: "http://localhost:3000",
        localStorage: [],
      },
    ],
  };

  const fs = await import("node:fs");
  const path = await import("node:path");
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(state, null, 2));
}
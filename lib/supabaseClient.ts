import { createClient, type SupabaseClient, type User as SupabaseUser } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

// ──────────────────────────────────────────────────────────────
// SECURITY BOUNDARY
//
// This file exports TWO distinct Supabase clients with very
// different permission levels:
//
// 1. `getSupabaseAdmin()` — uses the SERVICE ROLE KEY.  This
//    client bypasses Row-Level Security (RLS) and should ONLY be
//    used inside server-side code: API routes (/app/api/**),
//    Server Actions, or getServerSideProps.  NEVER import this
//    in a client component — doing so leaks the secret.
//
// 2. `getSupabase()` — uses the ANON KEY.  This client respects
//    RLS and is safe to use in Client Components, Server
//    Components, and any browser-side code.
// ──────────────────────────────────────────────────────────────

let _supabase: SupabaseClient | null = null;
let _supabaseAdmin: SupabaseClient | null = null;

/** Public client — respects RLS, safe for client components & browser. */
export function getSupabase(): SupabaseClient {
  if (!_supabase) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key)
      throw new Error(
        "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY",
      );
    _supabase = createClient(url, key);
  }
  return _supabase;
}

/**
 * Admin client — bypasses RLS.
 * USE ONLY in server-side code (API routes, Server Actions).
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (!_supabaseAdmin) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key)
      throw new Error(
        "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY",
      );
    _supabaseAdmin = createClient(url, key);
  }
  return _supabaseAdmin;
}

/**
 * Verifies a Supabase `Authorization: Bearer <access_token>` header on the server.
 * Never trust client-supplied email/userId fields without verifying the JWT via Supabase.
 */
export async function verifySupabaseBearerToken(
  req: NextRequest,
): Promise<{ user: SupabaseUser | null; error: string | null }> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return { user: null, error: "Missing authorization token" };
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return { user: null, error: "Missing authorization token" };
  }

  const supabase = getSupabaseAdmin();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);

  if (error || !user) {
    return { user: null, error: "Invalid or expired authentication token" };
  }

  return { user, error: null };
}

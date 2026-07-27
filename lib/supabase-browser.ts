"use client";

import { createClient } from "@supabase/supabase-js";

/**
 * Browser-side Supabase client — used ONLY for initiating OAuth
 * sign-in (Google).  This client uses the anon key and is safe
 * for Client Components.  Do NOT use this for data queries.
 */
export function createBrowserClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

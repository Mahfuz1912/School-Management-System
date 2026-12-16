import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { verifySupabaseBearerToken } from "@/lib/supabaseClient";

/**
 * Generates normalized Bangladeshi and raw phone variants for matching
 * guardianPhoneNumber values regardless of leading 0 / 880 / +880 format.
 */
export function getPhoneVariants(rawPhone: string): string[] {
  const trimmed = rawPhone.trim();
  const digits = trimmed.replace(/\D/g, "");
  const variants = new Set<string>([trimmed]);
  if (digits.startsWith("880") && digits.length >= 13) {
    variants.add(`+${digits}`);
    variants.add(`0${digits.slice(3)}`);
  } else if (digits.startsWith("0")) {
    variants.add(`+880${digits.slice(1)}`);
  }
  return Array.from(variants);
}

/**
 * Resolves the authenticated parent's phone number either from the app
 * PARENT session cookie or a Supabase Phone Auth bearer token.
 */
export async function getAuthenticatedParentPhone(
  request: NextRequest,
): Promise<string | null> {
  const session = await getSession();
  if (session?.role === "PARENT" && session.userId) {
    return session.userId;
  }

  const { user } = await verifySupabaseBearerToken(request);
  return user?.phone ?? null;
}

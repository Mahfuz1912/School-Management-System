import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function omitPasswordHash<T extends { passwordHash?: unknown }>(
  record: T,
): Omit<T, "passwordHash"> {
  const { passwordHash: _passwordHash, ...safe } = record;
  void _passwordHash;
  return safe;
}

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateImageFile(
  file: File,
): { ok: true; ext: string } | { ok: false; error: string } {
  const ext = ALLOWED_IMAGE_TYPES[file.type];
  if (!ext) {
    return {
      ok: false,
      error: "Only JPEG, PNG, WebP, or GIF images are allowed",
    };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: "File size must be under 5 MB" };
  }
  return { ok: true, ext };
}

const rateLimitStore = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  const timestamps = (rateLimitStore.get(key) ?? []).filter(
    (t) => now - t < windowMs,
  );
  if (timestamps.length >= limit) {
    rateLimitStore.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateLimitStore.set(key, timestamps);
  return true;
}

/**
 * Parses an "HH:mm" or "HH:mm:ss" time string into a UTC Date on 1970-01-01
 * so Prisma `@db.Time` comparisons and writes never shift across server timezones.
 */
export function parseTimeOnlyUtc(timeStr: string): Date | null {
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(timeStr.trim());
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  const ss = match[3] ? Number(match[3]) : 0;
  if (hh > 23 || mm > 59 || ss > 59) return null;
  return new Date(Date.UTC(1970, 0, 1, hh, mm, ss));
}

/**
 * Returns today's date as UTC midnight (YYYY-MM-DDT00:00:00.000Z),
 * matching Postgres `@db.Date` and browser `toISOString().split("T")[0]`.
 */
export function getTodayUtcDate(): Date {
  const dateStr = new Date().toISOString().split("T")[0];
  return new Date(`${dateStr}T00:00:00.000Z`);
}

/**
 * Formats a Prisma `@db.Time` ISO string ("1970-01-01T09:30:00.000Z")
 * or "HH:mm[:ss]" string into "9:30 AM".
 */
export function formatRoutineTime(timeStr: string): string {
  let h = 0;
  let m = 0;
  if (timeStr.includes("T")) {
    const parsed = new Date(timeStr);
    if (!Number.isNaN(parsed.getTime())) {
      h = parsed.getUTCHours();
      m = parsed.getUTCMinutes();
    }
  } else {
    const parts = timeStr.split(":");
    h = parseInt(parts[0] ?? "0", 10);
    m = parseInt(parts[1] ?? "0", 10);
  }
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

/**
 * Distributed rate limiter using Upstash Redis REST API when configured
 * (UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN), falling back to
 * local in-memory rate limiting for single-instance/dev environments.
 */
export async function checkRateLimitDistributed(
  key: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    return checkRateLimit(key, limit, windowMs);
  }

  try {
    const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
    const redisKey = `ratelimit:${key}`;
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, windowSeconds, "NX"],
      ]),
    });

    if (!res.ok) {
      return checkRateLimit(key, limit, windowMs);
    }

    const data = (await res.json()) as { result?: number }[];
    const count = data?.[0]?.result;
    if (typeof count === "number") {
      return count <= limit;
    }
    return checkRateLimit(key, limit, windowMs);
  } catch {
    return checkRateLimit(key, limit, windowMs);
  }
}

/**
 * Extracts client IP address from standard proxy headers for rate limiting.
 */
export function getClientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

/**
 * Validates that an optional URL uses http(s) or a safe relative path (blocks javascript:/data: URIs).
 */
export function isSafeHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

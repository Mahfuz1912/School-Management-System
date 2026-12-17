// tests/e2e-admin/support/env.ts
// Reads .env then .env.local (Next.js precedence). Manual parser, no dynamic imports.
// Validates allowed DB ref and QA_CONFIRM flag.

import fs from "node:fs";
import path from "node:path";

const ALLOWED_DB_REF = "gjuyisgryhppvghyczdr";
const REQUIRED_VARS = [
  "DATABASE_URL",
  "SESSION_SECRET",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
];

function parseEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  const content = fs.readFileSync(filePath, "utf-8");
  const env: Record<string, string> = {};
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const exportPrefix = trimmed.startsWith("export ") ? 7 : 0;
    const contentAfterExport = trimmed.slice(exportPrefix);
    const eqIdx = contentAfterExport.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = contentAfterExport.slice(0, eqIdx).trim();
    let val = contentAfterExport.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function loadEnvWithPrecedence(): Record<string, string> {
  // Next.js reads .env then .env.local (local overrides)
  const envPath = path.resolve(process.cwd(), ".env");
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  const baseEnv = parseEnvFile(envPath);
  const localEnv = parseEnvFile(envLocalPath);
  return { ...baseEnv, ...localEnv };
}

export function loadValidatedEnv(): Record<string, string> {
  const merged = loadEnvWithPrecedence();
  const env: Record<string, string> = {};
  for (const key of REQUIRED_VARS) {
    const val = merged[key] ?? process.env[key];
    if (!val) {
      throw new Error(`Missing required env var: ${key} (set it in .env or .env.local)`);
    }
    env[key] = val;
  }
  return env;
}

export function validateEnvAndGetDbUrl(): string {
  // 1) QA confirmation flag
  if (process.env.QA_CONFIRM !== "I_UNDERSTAND_SHARED_DB") {
    throw new Error(
      'Set env var QA_CONFIRM="I_UNDERSTAND_SHARED_DB" to confirm you are testing against the shared dev database.'
    );
  }

  // 2) Load and validate env
  const env = loadValidatedEnv();
  const dbUrl = env.DATABASE_URL;

  // 3) Allowed DB ref check (pooler username format: postgres.<ref>)
  if (!dbUrl.includes(ALLOWED_DB_REF)) {
    // Extract host for error message (no passwords)
    let host = "unknown";
    try {
      const url = new URL(dbUrl);
      host = url.hostname;
    } catch {
      // ignore
    }
    throw new Error(
      `DATABASE_URL must contain allowed ref "${ALLOWED_DB_REF}" (found host: ${host}). ` +
      `Aborting: unknown database.`
    );
  }

  // 4) Print ref and host (no passwords, no full URLs)
  let host = "unknown";
  try {
    const url = new URL(dbUrl);
    host = url.hostname;
  } catch {
    // ignore
  }
  console.log(`[env] Using database ref: ${ALLOWED_DB_REF} (host: ${host})`);

  return dbUrl;
}

export function getValidatedBaseUrl(): string {
  const base = process.env.BASE_URL ?? "http://localhost:3000";
  if (!base.startsWith("http://localhost:") && !base.startsWith("http://127.0.0.1:")) {
    throw new Error(
      `BASE_URL must be http://localhost:<port> or http://127.0.0.1:<port> (got "${base}")`
    );
  }
  return base;
}

export function getEnvVar(key: string): string {
  const merged = loadEnvWithPrecedence();
  const val = merged[key] ?? process.env[key];
  if (!val) throw new Error(`Missing env var: ${key} (set it in .env or .env.local)`);
  return val;
}

export function assertQaSlug(slug: string): void {
  if (!slug.startsWith("qa-")) {
    throw new Error(`Slug must start with "qa-" (got: ${slug})`);
  }
}
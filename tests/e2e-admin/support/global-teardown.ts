// tests/e2e-admin/support/global-teardown.ts
// Invariant check: count non-QA rows after tests and warn if changed

import { validateEnvAndGetDbUrl } from "./env";
import { PrismaClient } from "@prisma/client";

const dbUrl = validateEnvAndGetDbUrl();

// Import the snapshot from global-setup (module-level variable)


let invariantSnapshot: Record<string, number> = {};

// Read the snapshot from a temp file written by global-setup
async function loadSnapshot(): Promise<Record<string, number> | null> {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const filePath = path.resolve(process.cwd(), "tests/e2e-admin/.invariant-snapshot.json");
  try {
    const content = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(content);
  } catch {
    return null;
  }
}

async function saveSnapshot(snapshot: Record<string, number>): Promise<void> {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const filePath = path.resolve(process.cwd(), "tests/e2e-admin/.invariant-snapshot.json");
  fs.writeFileSync(filePath, JSON.stringify(snapshot, null, 2));
}

export default async function globalTeardown() {
  const snapshot = await loadSnapshot();
  if (!snapshot) {
    console.log("[invariant] No snapshot found, skipping invariant check");
    return;
  }

  const prisma = new PrismaClient({ datasources: { db: { url: validateEnvAndGetDbUrl() } } });

  const nonQaSchools = await prisma.school.count({ where: { slug: { not: { startsWith: "qa-" } } } });
  const nonQaUsers = await prisma.user.count({
    where: { school: { slug: { not: { startsWith: "qa-" } } } }
  });
  const nonQaStudents = await prisma.student.count({
    where: { school: { slug: { not: { startsWith: "qa-" } } } }
  });
  const nonQaClasses = await prisma.class.count({
    where: { school: { slug: { not: { startsWith: "qa-" } } } }
  });
  const nonQaSections = await prisma.section.count({
    where: { school: { slug: { not: { startsWith: "qa-" } } } }
  });
  const nonQaNotices = await prisma.notice.count({
    where: { school: { slug: { not: { startsWith: "qa-" } } } }
  });

  const after = {
    schools: nonQaSchools,
    users: nonQaUsers,
    students: nonQaStudents,
    classes: nonQaClasses,
    sections: nonQaSections,
    notices: nonQaNotices,
  };

  console.log("[invariant] Post-test non-QA counts:", after);

  let hasDiff = false;
  const keys = Object.keys(snapshot) as Array<keyof typeof snapshot>;
  for (const key of keys) {
    const before = snapshot[key];
    const afterVal = after[key as keyof typeof after];
    if (before !== afterVal) {
      console.warn(`[invariant] WARNING: ${key} changed from ${before} to ${afterVal}`);
      hasDiff = true;
    }
  }

  if (hasDiff) {
    console.error("[invariant] NON-QA DATA MODIFIED DURING TESTS — investigate immediately!");
  } else {
    console.log("[invariant] OK: non-QA data unchanged");
  }

  // Clean up snapshot file
  const fs = await import("node:fs");
  const path = await import("node:path");
  const filePath = path.resolve(process.cwd(), "tests/e2e-admin/.invariant-snapshot.json");
  try { fs.unlinkSync(filePath); } catch { /* ignore */ }

  await prisma.$disconnect();
}
// tests/e2e-admin/support/global-setup.ts
// Runs guard → invariant snapshot → seedAll → server check → storage states

import { validateEnvAndGetDbUrl, getValidatedBaseUrl } from "./env";
import { seedAll } from "./seed";
import { writeAuthState } from "./session";
import { PrismaClient } from "@prisma/client";

const dbUrl = validateEnvAndGetDbUrl();

// Snapshot store for invariant check
let invariantSnapshot: Record<string, number> = {};

export default async function globalSetup() {
  // 1) Env guard (already run at module load)
  const baseUrl = getValidatedBaseUrl();

  // 2) Invariant snapshot: count non-QA rows before seeding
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

  invariantSnapshot = {
    schools: nonQaSchools,
    users: nonQaUsers,
    students: nonQaStudents,
    classes: nonQaClasses,
    sections: nonQaSections,
    notices: nonQaNotices,
  };

  // Save snapshot for teardown comparison
  const fs = await import("node:fs");
  const path = await import("node:path");
  const filePath = path.resolve(process.cwd(), "tests/e2e-admin/.invariant-snapshot.json");
  fs.writeFileSync(filePath, JSON.stringify(invariantSnapshot, null, 2));

  console.log("[invariant] Pre-seed non-QA counts:", invariantSnapshot);

  await prisma.$disconnect();

  // 2) Seed
  const seedResult = await seedAll();

  // 3) Server-matches-seed check (QA schools are unlisted, so check direct page)
  const res = await fetch(`${baseUrl}/qa-school-a`);
  if (!res.ok) {
    throw new Error(`Server check failed: GET /qa-school-a returned ${res.status}`);
  }

  // 4) Write auth states for admins and head teachers using real IDs from seed
  await writeAuthState(
    seedResult.adminA.id,
    seedResult.schoolA.id,
    seedResult.schoolA.slug,
    "tests/e2e-admin/.auth/admin-a.json"
  );
  await writeAuthState(
    seedResult.adminB.id,
    seedResult.schoolB.id,
    seedResult.schoolB.slug,
    "tests/e2e-admin/.auth/admin-b.json"
  );
  await writeAuthState(
    seedResult.adminQ.id,
    seedResult.schoolQ.id,
    seedResult.schoolQ.slug,
    "tests/e2e-admin/.auth/admin-q.json"
  );
  await writeAuthState(
    seedResult.headTeacherA.id,
    seedResult.schoolA.id,
    seedResult.schoolA.slug,
    "tests/e2e-admin/.auth/headteacher-a.json",
    "HEADTEACHER"
  );
  await writeAuthState(
    seedResult.headTeacherB.id,
    seedResult.schoolB.id,
    seedResult.schoolB.slug,
    "tests/e2e-admin/.auth/headteacher-b.json",
    "HEADTEACHER"
  );
  await writeAuthState(
    seedResult.headTeacherQ.id,
    seedResult.schoolQ.id,
    seedResult.schoolQ.slug,
    "tests/e2e-admin/.auth/headteacher-q.json",
    "HEADTEACHER"
  );
  await writeAuthState(
    seedResult.teacherA.id,
    seedResult.schoolA.id,
    seedResult.schoolA.slug,
    "tests/e2e-admin/.auth/teacher-a.json",
    "TEACHER"
  );
  await writeAuthState(
    seedResult.teacherB.id,
    seedResult.schoolB.id,
    seedResult.schoolB.slug,
    "tests/e2e-admin/.auth/teacher-b.json",
    "TEACHER"
  );
  await writeAuthState(
    seedResult.teacherQ.id,
    seedResult.schoolQ.id,
    seedResult.schoolQ.slug,
    "tests/e2e-admin/.auth/teacher-q.json",
    "TEACHER"
  );
  await writeAuthState(
    seedResult.studentA.id,
    seedResult.schoolA.id,
    seedResult.schoolA.slug,
    "tests/e2e-admin/.auth/student-a.json",
    "STUDENT"
  );
  await writeAuthState(
    seedResult.studentB.id,
    seedResult.schoolB.id,
    seedResult.schoolB.slug,
    "tests/e2e-admin/.auth/student-b.json",
    "STUDENT"
  );
  await writeAuthState(
    "+8801700000001",  // Parent A phone number as userId (per parent-auth.ts)
    seedResult.schoolA.id,
    seedResult.schoolA.slug,
    "tests/e2e-admin/.auth/parent-a.json",
    "PARENT"
  );
  await writeAuthState(
    "+8801700000002",  // Parent B phone number as userId (per parent-auth.ts)
    seedResult.schoolB.id,
    seedResult.schoolB.slug,
    "tests/e2e-admin/.auth/parent-b.json",
    "PARENT"
  );

  console.log("Global setup complete. Auth states written.");
}
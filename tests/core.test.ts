import test from "node:test";
import assert from "node:assert/strict";
import {
  FALLBACK_GRADE_RULES,
  resolveGrade,
  selectPreferredGradeSystem,
  summarizeExamSubjects,
} from "../lib/grading.ts";
import {
  checkRateLimit,
  formatRoutineTime,
  getClientIp,
  isSafeHttpUrl,
  omitPasswordHash,
  parseTimeOnlyUtc,
  validateImageFile,
} from "../lib/utils.ts";
import {
  checkTenantQuota,
  isReservedSlug,
  isSchoolAccessible,
  sanitizeSlug,
} from "../lib/tenant-utils.ts";
import { getPackageByTier, getPackagePrice } from "../lib/plans.ts";

test("resolveGrade matches boundaries using custom rules", () => {
  const rules = [
    { letter: "A+", minMarks: 80, maxMarks: 100, gpaPoints: 5.0 },
    { letter: "A", minMarks: 70, maxMarks: 79.99, gpaPoints: 4.0 },
    { letter: "F", minMarks: 0, maxMarks: 32.99, gpaPoints: 0.0 },
  ];
  assert.deepEqual(resolveGrade(85, rules), { letter: "A+", gpaPoints: 5.0 });
  assert.deepEqual(resolveGrade(75, rules), { letter: "A", gpaPoints: 4.0 });
  assert.deepEqual(resolveGrade(20, rules), { letter: "F", gpaPoints: 0.0 });
});

test("summarizeExamSubjects computes GPA and fails entire exam if any subject fails", () => {
  const system = { type: "GPA", rules: FALLBACK_GRADE_RULES };

  const passing = summarizeExamSubjects(
    [
      { subjectName: "Math", marksObtained: 85, totalMarks: 100 },
      { subjectName: "English", marksObtained: 75, totalMarks: 100 },
    ],
    system,
  );
  assert.equal(passing.passed, true);
  assert.equal(passing.overallPercentage, 80);
  assert.equal(passing.overallGpa, 4.5);
  assert.equal(passing.overallGrade, "A");

  const failing = summarizeExamSubjects(
    [
      { subjectName: "Math", marksObtained: 90, totalMarks: 100 },
      { subjectName: "English", marksObtained: 25, totalMarks: 100 },
    ],
    system,
  );
  assert.equal(failing.passed, false);
  assert.equal(failing.overallGrade, "F");
  assert.equal(failing.overallGpa, 0);
});

test("selectPreferredGradeSystem prioritizes GPA > CGPA > TOTAL_MARK", () => {
  const chosen = selectPreferredGradeSystem([
    { type: "TOTAL_MARK", rules: FALLBACK_GRADE_RULES },
    { type: "CGPA", rules: FALLBACK_GRADE_RULES },
  ]);
  assert.equal(chosen.type, "CGPA");
});

test("parseTimeOnlyUtc parses valid HH:mm strings in UTC and rejects invalid", () => {
  const d = parseTimeOnlyUtc("09:30");
  assert.ok(d instanceof Date);
  assert.equal(d.toISOString(), "1970-01-01T09:30:00.000Z");
  assert.equal(parseTimeOnlyUtc("25:00"), null);
  assert.equal(parseTimeOnlyUtc("invalid"), null);
});

test("omitPasswordHash removes passwordHash without mutating other fields", () => {
  const safe = omitPasswordHash({
    id: "u1",
    fullName: "Test User",
    passwordHash: "secret-hash",
  });
  assert.deepEqual(safe, { id: "u1", fullName: "Test User" });
  assert.equal("passwordHash" in safe, false);
});

test("checkRateLimit allows up to limit and blocks excess requests", () => {
  const key = `test-ip-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 60_000), true);
  assert.equal(checkRateLimit(key, 2, 60_000), true);
  assert.equal(checkRateLimit(key, 2, 60_000), false);
});

test("formatRoutineTime formats ISO timestamps and HH:MM strings in 12-hour format", () => {
  assert.equal(formatRoutineTime("1970-01-01T09:30:00.000Z"), "9:30 AM");
  assert.equal(formatRoutineTime("1970-01-01T14:05:00.000Z"), "2:05 PM");
  assert.equal(formatRoutineTime("00:15:00"), "12:15 AM");
});

test("sanitizeSlug normalizes school names and detects reserved slugs", () => {
  assert.equal(
    sanitizeSlug("  Greenwood International School! "),
    "greenwood-international-school",
  );
  assert.equal(isReservedSlug("admin"), true);
  assert.equal(isReservedSlug("super-admin"), true);
  assert.equal(isReservedSlug("greenwood"), false);
});

test("isSchoolAccessible enforces active, trial expiry, pending, rejected, and suspended states", () => {
  const future = new Date(Date.now() + 86_400_000);
  const past = new Date(Date.now() - 86_400_000);

  assert.equal(isSchoolAccessible({ status: "ACTIVE", trialEndsAt: null }).ok, true);
  assert.equal(isSchoolAccessible({ status: "TRIAL", trialEndsAt: future }).ok, true);
  assert.equal(isSchoolAccessible({ status: "TRIAL", trialEndsAt: past }).ok, false);
  assert.equal(isSchoolAccessible({ status: "PENDING", trialEndsAt: null }).ok, false);
  assert.equal(isSchoolAccessible({ status: "REJECTED", trialEndsAt: null }).ok, false);
  assert.equal(isSchoolAccessible({ status: "SUSPENDED", trialEndsAt: future }).ok, false);
});

test("checkTenantQuota blocks additions exceeding plan limit", () => {
  assert.equal(checkTenantQuota(99, 100, 1).ok, true);
  assert.equal(checkTenantQuota(100, 100, 1).ok, false);
  assert.equal(checkTenantQuota(95, 100, 10).ok, false);
});

test("getPackageByTier and getPackagePrice return consistent pricing", () => {
  assert.equal(getPackageByTier("PRO").maxStudents, 2500);
  assert.equal(getPackagePrice("BASIC", "MONTHLY"), 1500);
  assert.equal(getPackagePrice("BASIC", "YEARLY"), 15000);
});

test("isSafeHttpUrl allows http(s) and relative paths but blocks javascript:/protocol-relative URLs", () => {
  assert.equal(isSafeHttpUrl(""), true);
  assert.equal(isSafeHttpUrl("https://school.edu.bd"), true);
  assert.equal(isSafeHttpUrl("http://localhost:3000/logo.png"), true);
  assert.equal(isSafeHttpUrl("/uploads/logo.png"), true);
  assert.equal(isSafeHttpUrl("//evil.example/payload"), false);
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpUrl("data:text/html,<script>alert(1)</script>"), false);
});

test("getClientIp extracts first forwarded IP cleanly", () => {
  const req1 = new Request("http://localhost/api/test", {
    headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
  });
  assert.equal(getClientIp(req1), "203.0.113.10");
  const req2 = new Request("http://localhost/api/test", {
    headers: { "x-real-ip": "198.51.100.7" },
  });
  assert.equal(getClientIp(req2), "198.51.100.7");
  assert.equal(getClientIp(new Request("http://localhost/api/test")), "unknown");
});

test("validateImageFile accepts supported types under 5MB and rejects invalid types/sizes", () => {
  const pngFile = new File([new Uint8Array([137, 80, 78, 71])], "logo.png", {
    type: "image/png",
  });
  assert.deepEqual(validateImageFile(pngFile), { ok: true, ext: "png" });

  const svgFile = new File(["<svg/>"], "xss.svg", { type: "image/svg+xml" });
  assert.equal(validateImageFile(svgFile).ok, false);

  const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.jpg", {
    type: "image/jpeg",
  });
  assert.equal(validateImageFile(oversized).ok, false);
});

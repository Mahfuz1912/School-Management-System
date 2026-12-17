// tests/e2e-admin/parent-session.spec.ts
// Validates parent session cookie behavior per proxy.ts and parent dashboard

import { test, expect } from "@playwright/test";

// ---- PARENT A (qa-school-a) ----
test.describe("Parent A on qa-school-a dashboard", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/parent-a.json" });

  test("opens /qa-school-a/parent/dashboard and sees dashboard (URL unchanged + stable element)", async ({ page }) => {
    const res = await page.goto("/qa-school-a/parent/dashboard");
    expect(res?.status()).toBeLessThan(400);
    await expect(page).toHaveURL(/\/qa-school-a\/parent\/dashboard$/);

    // Stable element - "Parent Dashboard" heading from app/parent/dashboard/page.tsx line 267
    await expect(page.locator("h1")).toContainText("Parent Dashboard");
  });
});

// ---- CROSS-SCHOOL & CROSS-ROLE BLOCK ----
test.describe("Parent A cross-school and cross-role blocking", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/parent-a.json" });

  test("opening /qa-school-b/parent/dashboard is NOT redirected (PARENT bypasses cross-school check per proxy.ts)", async ({ page }) => {
    const res = await page.goto("/qa-school-b/parent/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts lines 146-150: PARENT role bypasses cross-school check (condition skips PARENT)
    // So the URL stays on the requested school's dashboard
    await expect(page).toHaveURL(/\/qa-school-b\/parent\/dashboard$/);
    // Should show the requested school's dashboard (no redirect)
    await expect(page.locator("h1")).toContainText("Parent Dashboard");
  });

  test("opening /super-admin/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/super-admin/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts: /super-admin only allows SUPER_ADMIN
    await expect(page).not.toHaveURL(/\/super-admin\/dashboard$/);
    // Parent redirected to base /parent/dashboard (proxy.ts base path)
    await expect(page).toHaveURL(/\/parent\/dashboard$/);
  });

  test("opening /admin/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/admin/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts: /admin only allows ADMIN
    await expect(page).not.toHaveURL(/\/admin\/dashboard$/);
    // Parent redirected to base /parent/dashboard
    await expect(page).toHaveURL(/\/parent\/dashboard$/);
  });

  test("opening /headteacher/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/headteacher/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts: /headteacher only allows HEADTEACHER
    await expect(page).not.toHaveURL(/\/headteacher\/dashboard$/);
    await expect(page).toHaveURL(/\/parent\/dashboard$/);
  });

  test("opening /teacher/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/teacher/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts: /teacher only allows TEACHER
    await expect(page).not.toHaveURL(/\/teacher\/dashboard$/);
    await expect(page).toHaveURL(/\/parent\/dashboard$/);
  });

  test("opening /student/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/student/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts: /student only allows STUDENT
    await expect(page).not.toHaveURL(/\/student\/dashboard$/);
    await expect(page).toHaveURL(/\/parent\/dashboard$/);
  });
});

// ---- API ACCESS ----
test.describe("Parent A API access", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/parent-a.json" });

  test("GET /api/parent/students returns 200", async ({ page }) => {
    const res = await page.request.get("/api/parent/students");
    expect(res.status()).toBe(200);
  });
});

test.describe("API without cookie", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("GET /api/parent/students without cookie is 401 or 403", async ({ request }) => {
    const res = await request.get("/api/parent/students");
    expect([401, 403]).toContain(res.status());
  });
});
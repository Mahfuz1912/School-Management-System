// tests/e2e-admin/headteacher-session.spec.ts
// Validates head teacher session cookie behavior per proxy.ts and headteacher dashboard

import { test, expect } from "@playwright/test";

// ---- HEADTEACHER A (qa-school-a) ----
test.describe("HeadTeacher A on qa-school-a dashboard", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/headteacher-a.json" });

  test("opens /qa-school-a/headteacher/dashboard and sees dashboard (URL unchanged + stable element)", async ({ page }) => {
    const res = await page.goto("/qa-school-a/headteacher/dashboard");
    expect(res?.status()).toBeLessThan(400);
    await expect(page).toHaveURL(/\/qa-school-a\/headteacher\/dashboard$/);

    // Stable element - "Total Students" card title from app/headteacher/dashboard/page.tsx line 83-85
    await expect(page.locator("text=Total Students")).toBeVisible();
  });
});

// ---- CROSS-SCHOOL & SUPER-ADMIN/ADMIN BLOCK ----
test.describe("HeadTeacher A cross-school and cross-role blocking", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/headteacher-a.json" });

  test("opening /qa-school-b/headteacher/dashboard is redirected away from that URL", async ({ page }) => {
    const res = await page.goto("/qa-school-b/headteacher/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts lines 146-160: cross-school slug mismatch redirects to own school's dashboard
    await expect(page).not.toHaveURL(/\/qa-school-b\/headteacher\/dashboard$/);
    // proxy.ts line 135: redirect target is `${session.schoolSlug}/headteacher/dashboard`
    await expect(page).toHaveURL(/\/qa-school-a\/headteacher\/dashboard$/);
    // Should show own school's dashboard (Total Students card visible)
    await expect(page.locator("text=Total Students")).toBeVisible();
    // Should NOT show the blocked school's name
    await expect(page.locator("text=QA School B")).not.toBeVisible();
  });

  test("opening /super-admin/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/super-admin/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts line 7: /super-admin only allows SUPER_ADMIN
    await expect(page).not.toHaveURL(/\/super-admin\/dashboard$/);
    // HeadTeacher redirected to base /headteacher/dashboard (proxy.ts lines 199-205)
    await expect(page).toHaveURL(/\/headteacher\/dashboard$/);
  });

  test("opening /admin/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/admin/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts line 9: /admin only allows ADMIN
    await expect(page).not.toHaveURL(/\/admin\/dashboard$/);
    // HeadTeacher redirected to base /headteacher/dashboard (proxy.ts lines 199-205)
    await expect(page).toHaveURL(/\/headteacher\/dashboard$/);
  });
});

// ---- API ACCESS ----
test.describe("HeadTeacher A API access", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/headteacher-a.json" });

  test("GET /api/headteacher/dashboard returns 200", async ({ page }) => {
    const res = await page.request.get("/api/headteacher/dashboard");
    expect(res.status()).toBe(200);
  });
});

test.describe("API without cookie", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("GET /api/headteacher/dashboard without cookie is 401 or 403", async ({ request }) => {
    const res = await request.get("/api/headteacher/dashboard");
    expect([401, 403]).toContain(res.status());
  });
});
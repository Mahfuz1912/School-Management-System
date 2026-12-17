// tests/e2e-admin/teacher-session.spec.ts
// Validates teacher session cookie behavior per proxy.ts and teacher dashboard

import { test, expect } from "@playwright/test";

// ---- TEACHER A (qa-school-a) ----
test.describe("Teacher A on qa-school-a dashboard", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/teacher-a.json" });

  test("opens /qa-school-a/teacher/dashboard and sees dashboard (URL unchanged + stable element)", async ({ page }) => {
    const res = await page.goto("/qa-school-a/teacher/dashboard");
    expect(res?.status()).toBeLessThan(400);
    await expect(page).toHaveURL(/\/qa-school-a\/teacher\/dashboard$/);

    // Stable element - "Today's Check-in" card from app/teacher/dashboard/page.tsx line 90-91
    await expect(page.locator("text=Today's Check-in")).toBeVisible();
  });
});

// ---- CROSS-SCHOOL & SUPER-ADMIN/ADMIN/HEADTEACHER BLOCK ----
test.describe("Teacher A cross-school and cross-role blocking", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/teacher-a.json" });

  test("opening /qa-school-b/teacher/dashboard is redirected away from that URL", async ({ page }) => {
    const res = await page.goto("/qa-school-b/teacher/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts lines 146-160: cross-school slug mismatch redirects to own school's dashboard
    await expect(page).not.toHaveURL(/\/qa-school-b\/teacher\/dashboard$/);
    // proxy.ts line 135: redirect target is `${session.schoolSlug}/teacher/dashboard`
    await expect(page).toHaveURL(/\/qa-school-a\/teacher\/dashboard$/);
    // Should show own school's dashboard (Today's Check-in card visible)
    await expect(page.locator("text=Today's Check-in")).toBeVisible();
    // Should NOT show the blocked school's name
    await expect(page.locator("text=QA School B")).not.toBeVisible();
  });

  test("opening /super-admin/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/super-admin/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts line 7: /super-admin only allows SUPER_ADMIN
    await expect(page).not.toHaveURL(/\/super-admin\/dashboard$/);
    // Teacher redirected to base /teacher/dashboard (proxy.ts lines 199-206)
    await expect(page).toHaveURL(/\/teacher\/dashboard$/);
  });

  test("opening /admin/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/admin/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts line 9: /admin only allows ADMIN
    await expect(page).not.toHaveURL(/\/admin\/dashboard$/);
    // Teacher redirected to base /teacher/dashboard (proxy.ts lines 199-206)
    await expect(page).toHaveURL(/\/teacher\/dashboard$/);
  });

  test("opening /headteacher/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/headteacher/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts line 10: /headteacher only allows HEADTEACHER
    await expect(page).not.toHaveURL(/\/headteacher\/dashboard$/);
    // Teacher redirected to base /teacher/dashboard (proxy.ts lines 199-206)
    await expect(page).toHaveURL(/\/teacher\/dashboard$/);
  });
});

// ---- API ACCESS ----
test.describe("Teacher A API access", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/teacher-a.json" });

  test("GET /api/teacher/dashboard returns 200", async ({ page }) => {
    const res = await page.request.get("/api/teacher/dashboard");
    expect(res.status()).toBe(200);
  });
});

test.describe("API without cookie", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("GET /api/teacher/dashboard without cookie is 401 or 403", async ({ request }) => {
    const res = await request.get("/api/teacher/dashboard");
    expect([401, 403]).toContain(res.status());
  });
});
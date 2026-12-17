// tests/e2e-admin/student-session.spec.ts
// Validates student session cookie behavior per proxy.ts and student dashboard

import { test, expect } from "@playwright/test";

// ---- STUDENT A (qa-school-a) ----
test.describe("Student A on qa-school-a dashboard", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/student-a.json" });

  test("opens /qa-school-a/student/dashboard and sees dashboard (URL unchanged + stable element)", async ({ page }) => {
    const res = await page.goto("/qa-school-a/student/dashboard");
    expect(res?.status()).toBeLessThan(400);
    await expect(page).toHaveURL(/\/qa-school-a\/student\/dashboard$/);

    // Stable element - "This Month Attendance" card from app/student/dashboard/page.tsx line 183
    await expect(page.locator("text=This Month Attendance")).toBeVisible();
  });
});

// ---- CROSS-SCHOOL & CROSS-ROLE BLOCK ----
test.describe("Student A cross-school and cross-role blocking", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/student-a.json" });

  test("opening /qa-school-b/student/dashboard is redirected away from that URL", async ({ page }) => {
    const res = await page.goto("/qa-school-b/student/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts: cross-school slug mismatch redirects to own school's dashboard
    await expect(page).not.toHaveURL(/\/qa-school-b\/student\/dashboard$/);
    await expect(page).toHaveURL(/\/qa-school-a\/student\/dashboard$/);
    // Should show own school's dashboard
    await expect(page.locator("text=This Month Attendance")).toBeVisible();
    // Should NOT show the blocked school's name
    await expect(page.locator("text=QA School B")).not.toBeVisible();
  });

  test("opening /super-admin/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/super-admin/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts: /super-admin only allows SUPER_ADMIN
    await expect(page).not.toHaveURL(/\/super-admin\/dashboard$/);
    // Student redirected to base /student/dashboard (proxy.ts base path)
    await expect(page).toHaveURL(/\/student\/dashboard$/);
  });

  test("opening /admin/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/admin/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts: /admin only allows ADMIN
    await expect(page).not.toHaveURL(/\/admin\/dashboard$/);
    // Student redirected to base /student/dashboard
    await expect(page).toHaveURL(/\/student\/dashboard$/);
  });

  test("opening /headteacher/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/headteacher/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts: /headteacher only allows HEADTEACHER
    await expect(page).not.toHaveURL(/\/headteacher\/dashboard$/);
    await expect(page).toHaveURL(/\/student\/dashboard$/);
  });

  test("opening /teacher/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/teacher/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts: /teacher only allows TEACHER
    await expect(page).not.toHaveURL(/\/teacher\/dashboard$/);
    await expect(page).toHaveURL(/\/student\/dashboard$/);
  });
});

// ---- API ACCESS ----
test.describe("Student A API access", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/student-a.json" });

  test("GET /api/student/dashboard returns 200", async ({ page }) => {
    const res = await page.request.get("/api/student/dashboard");
    expect(res.status()).toBe(200);
  });
});

test.describe("API without cookie", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("GET /api/student/dashboard without cookie is 401 or 403", async ({ request }) => {
    const res = await request.get("/api/student/dashboard");
    expect([401, 403]).toContain(res.status());
  });
});
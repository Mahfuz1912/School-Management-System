// tests/e2e-admin/admin-session.spec.ts
// Validates admin session cookie behavior per proxy.ts and admin dashboard markup

import { test, expect } from "@playwright/test";

// ---- ADMIN A (qa-school-a) ----
test.describe("Admin A on qa-school-a dashboard", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/admin-a.json" });

  test("opens /qa-school-a/admin/dashboard and sees dashboard (URL unchanged + stable element)", async ({ page }) => {
    const res = await page.goto("/qa-school-a/admin/dashboard");
    expect(res?.status()).toBeLessThan(400);
    await expect(page).toHaveURL(/\/qa-school-a\/admin\/dashboard$/);

    // Stable element from app/admin/dashboard/page.tsx lines 93-94:
    // <h1 className="text-2xl font-bold">{data.school?.name || "Admin Dashboard"}</h1>
    await expect(page.locator("h1")).toContainText("QA School A");
  });
});

// ---- CROSS-SCHOOL & SUPER-ADMIN BLOCK ----
test.describe("Admin A cross-school and super-admin blocking", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/admin-a.json" });

  test("opening /qa-school-b/admin/dashboard is redirected away from that URL", async ({ page }) => {
    const res = await page.goto("/qa-school-b/admin/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts lines 146-160: cross-school slug mismatch redirects to own school's dashboard
    await expect(page).not.toHaveURL(/\/qa-school-b\/admin\/dashboard$/);
    // proxy.ts line 133: redirect target is `${session.schoolSlug}/admin/dashboard`
    await expect(page).toHaveURL(/\/qa-school-a\/admin\/dashboard$/);
    // Should NOT show the admin dashboard h1 from the blocked school
    await expect(page.locator("h1")).not.toContainText("QA School B");
  });

  test("opening /super-admin/dashboard is redirected away", async ({ page }) => {
    const res = await page.goto("/super-admin/dashboard");
    expect(res?.status()).toBeLessThan(400);
    // Per proxy.ts line 7: /super-admin only allows SUPER_ADMIN
    await expect(page).not.toHaveURL(/\/super-admin\/dashboard$/);
    // ADMIN redirected to base /admin/dashboard (proxy.ts line 204: dashboards.ADMIN = "/admin/dashboard")
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
  });
});

// ---- API ACCESS ----
test.describe("Admin A API access", () => {
  test.use({ storageState: "tests/e2e-admin/.auth/admin-a.json" });

  test("GET /api/admin/dashboard returns 200", async ({ page }) => {
    const res = await page.request.get("/api/admin/dashboard");
    expect(res.status()).toBe(200);
  });
});

test.describe("API without cookie", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("GET /api/admin/dashboard without cookie is 401 or 403", async ({ request }) => {
    const res = await request.get("/api/admin/dashboard");
    expect([401, 403]).toContain(res.status());
  });
});
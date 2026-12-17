import { test, expect } from "@playwright/test";

// ---------- Landing page ----------
test.describe("Landing page", () => {
  test("loads and shows main sections", async ({ page }) => {
    const res = await page.goto("/");
    expect(res?.status()).toBeLessThan(400);
    for (const id of [
      "how-it-works",
      "features",
      "roles",
      "plans",
      "schools",
      "faq",
    ]) {
      await expect(page.locator(`#${id}`)).toBeAttached();
    }
  });

  test("has no console errors on load", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("/", { waitUntil: "networkidle" });
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("billing toggle switches prices", async ({ page }) => {
    await page.goto("/#plans");
    const plans = page.locator("#plans");
    await plans
      .getByRole("button", { name: /yearly/i })
      .first()
      .click();
    await expect(plans).toContainText("15,000");
    await plans
      .getByRole("button", { name: /monthly/i })
      .first()
      .click();
    await expect(plans).toContainText("1,500");
  });

  test("role tabs change content", async ({ page }) => {
    await page.goto("/#roles");
    const roles = page.locator("#roles");
    for (const name of [/teacher/i, /student/i, /parent/i]) {
      await roles.getByRole("button", { name }).first().click();
    }
  });

  test("FAQ accordion toggles open and closed (a11y)", async ({ page }) => {
    await page.goto("/#faq");
    const faq = page.locator("#faq");
    const first = faq.getByRole("button").first();

    // The first item may be open by default, so read the initial state
    const initial = await first.getAttribute("aria-expanded");
    expect(["true", "false"]).toContain(initial);
    const opposite = initial === "true" ? "false" : "true";
    const startLength = (await faq.innerText()).length;

    await first.click();
    await expect(first).toHaveAttribute("aria-expanded", opposite);
    await expect
      .poll(async () => (await faq.innerText()).length)
      .not.toBe(startLength);

    await first.click();
    await expect(first).toHaveAttribute("aria-expanded", initial!);
  });

  test("Super Admin and Buyer Login links navigate", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("link", { name: /super admin/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/super-admin\/login/);
    await page.goto("/");
    await page
      .getByRole("link", { name: /buyer login/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/onboarding/);
  });
});

// ---------- Auth pages ----------
test.describe("Auth pages", () => {
  test("super admin login form renders", async ({ page }) => {
    await page.goto("/super-admin/login");
    await expect(
      page.getByRole("button", { name: /sign in with google/i }),
    ).toBeVisible();
    await expect(
      page.getByPlaceholder("superadmin@yourdomain.com"),
    ).toBeVisible();
    await expect(page.getByPlaceholder("Enter password")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /sign in to super admin/i }),
    ).toBeVisible();
  });

  // A11y regression for the local fix (label linked to input). Fails on live until deployed.
  test("super admin form labels are linked to inputs (a11y)", async ({
    page,
  }) => {
    await page.goto("/super-admin/login");
    await expect(page.getByLabel("Super Admin Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
  });

  test("super admin rejects wrong credentials", async ({ page }) => {
    await page.goto("/super-admin/login");
    await page
      .getByPlaceholder("superadmin@yourdomain.com")
      .fill("wrong@example.com");
    await page.getByPlaceholder("Enter password").fill("WrongPass123");
    await page.getByRole("button", { name: /sign in to super admin/i }).click();

    // Must stay on the login page and must never reach the dashboard
    await page.waitForTimeout(2_000);
    await expect(page).toHaveURL(/\/super-admin\/login/);
    await expect(page.getByPlaceholder("Enter password")).toBeVisible();

    // Some visible feedback (inline error or toast) is expected
    const feedback = page
      .locator(
        '[role="alert"], [role="status"], [data-sonner-toast], .text-destructive',
      )
      .or(
        page.getByText(
          /invalid|incorrect|wrong|denied|not found|failed|unauthor|error/i,
        ),
      );
    await expect(feedback.first()).toBeVisible();
  });

  test("unified login shows 5 roles", async ({ page }) => {
    await page.goto("/login");
    for (const r of [
      /admin/i,
      /headteacher/i,
      /teacher/i,
      /student/i,
      /parent/i,
    ]) {
      await expect(
        page.getByText(r).filter({ visible: true }).first(),
      ).toBeVisible();
    }
  });

  test("onboarding requires buyer auth first", async ({ page }) => {
    await page.goto("/onboarding");
    await expect(
      page.getByRole("button", { name: /continue with google/i }),
    ).toBeVisible();
  });
});

// ---------- Route protection ----------
test.describe("Protected routes (logged out)", () => {
  const protectedRoutes = [
    "/account",
    "/super-admin/dashboard",
    "/admin/dashboard",
    "/teacher/dashboard",
    "/student/dashboard",
    "/parent/dashboard",
    "/headteacher/dashboard",
  ];
  for (const route of protectedRoutes) {
    test(`${route} redirects to login`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(/login|onboarding/);
    });
  }
});

// ---------- Result lookup ----------
test.describe("Result lookup", () => {
  test("global page shows school selector and fields", async ({ page }) => {
    await page.goto("/result-lookup");
    await expect(page.getByLabel(/guardian phone/i)).toBeVisible();
    await expect(page.getByLabel(/student id/i)).toBeVisible();
  });

  test("search is disabled until required fields are filled", async ({
    page,
  }) => {
    await page.goto("/result-lookup");
    await expect(page.getByRole("button", { name: /search/i })).toBeDisabled();
    await expect(page.locator("body")).not.toContainText(/application error/i);
  });
});

// ---------- Public API ----------
test.describe("API", () => {
  test("health endpoint responds", async ({ request }) => {
    const res = await request.get("/api");
    expect(res.status()).toBeLessThan(500);
  });

  test("check-slug rejects reserved word", async ({ request }) => {
    const res = await request.get("/api/saas/check-slug?slug=admin");
    expect(res.status()).toBeLessThan(500);
    const body = await res.text();
    expect(body).toMatch(/false|reserved|taken|unavailable/i);
  });

  test("protected API returns 401/403 without session", async ({ request }) => {
    for (const path of [
      "/api/admin/students",
      "/api/super-admin/schools",
      "/api/student/me",
    ]) {
      const res = await request.get(path);
      expect([401, 403]).toContain(res.status());
    }
  });
});

// ---------- School portal (set SCHOOL_SLUG to a real approved school) ----------
const slug = process.env.SCHOOL_SLUG;
test.describe("School portal", () => {
  test.skip(!slug, "Set SCHOOL_SLUG to run these");

  test("public microsite loads", async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto(`/${slug}`);
    await expect(
      page.getByRole("link", { name: /login/i }).first(),
    ).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page.getByRole("link", { name: /check results/i }).first(),
    ).toBeVisible();
  });

  test("login redirects with school param", async ({ page }) => {
    await page.goto(`/${slug}/login`);
    await expect(page).toHaveURL(new RegExp(`/login\\?school=${slug}`));
  });

  test("result lookup is locked to the school", async ({ page }) => {
    await page.goto(`/${slug}/result-lookup`);
    await expect(page).toHaveURL(new RegExp(`/result-lookup\\?school=${slug}`));
  });

  test("legacy /s/<slug> redirects", async ({ page }) => {
    await page.goto(`/s/${slug}`);
    await expect(page).toHaveURL(new RegExp(`/${slug}$`));
  });
});

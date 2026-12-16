import { test, expect } from "@playwright/test";

test.describe("Public Landing, Onboarding, Result Lookup & All Login Inputs", () => {
  test("Landing page interactive pricing, role tabs, FAQ, and mobile menu", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Run Every Campus Operation/i }),
    ).toBeVisible();

    // Navbar has only 2 logins (Super Admin + Buyer Login), no Portal Login or Get Started
    const header = page.locator("header");
    await expect(header.getByRole("link", { name: /Super Admin/i })).toBeVisible();
    await expect(header.getByRole("link", { name: /Buyer Login/i })).toBeVisible();
    await expect(header.getByRole("link", { name: /Portal Login/i })).toHaveCount(0);
    await expect(header.getByRole("link", { name: /Get Started/i })).toHaveCount(0);

    await page.getByRole("button", { name: /Yearly Billing/i }).click();
    await expect(page.getByText(/৳35,000/)).toBeVisible();

    await page.getByRole("button", { name: "Teacher", exact: true }).click();
    await expect(
      page.getByText(/Daily Attendance, Check-In & Marks Entry/i),
    ).toBeVisible();

    const proLink = page.locator('a[href*="/onboarding?plan=PRO"]').first();
    await expect(proLink).toHaveAttribute(
      "href",
      "/onboarding?plan=PRO&billing=YEARLY",
    );

    expect(pageErrors).toEqual([]);
  });

  test("Onboarding buyer auth inputs and validation", async ({ page }) => {
    await page.goto("/onboarding?plan=PRO&billing=YEARLY");
    await expect(
      page.getByRole("button", { name: /Continue with Google/i }),
    ).toBeVisible();

    const nameInput = page.getByPlaceholder("e.g. Rahim Uddin");
    const emailInput = page.getByPlaceholder("admin@yourschool.edu");
    const passwordInput = page.getByPlaceholder("Minimum 6 characters");

    await nameInput.fill("QA Buyer");
    await emailInput.fill("qa-buyer@example.com");
    await passwordInput.fill("123"); // invalid: < 6 chars
    await page
      .getByRole("button", { name: /Create Account & Choose Package/i })
      .click();

    const isInvalid = await passwordInput.evaluate(
      (el: HTMLInputElement) => !el.validity.valid,
    );
    expect(isInvalid).toBe(true);

    // Existing Account tab
    await page.getByRole("button", { name: "Existing Account" }).click();
    await page
      .getByPlaceholder("admin@yourschool.edu")
      .fill("qa-nonexistent@example.com");
    await page.getByPlaceholder("Minimum 6 characters").fill("wrongpass123");
    await page.getByRole("button", { name: /Sign In & Choose Package/i }).click();
    await expect(
      page.getByText(/Invalid email or password|No account/i).first(),
    ).toBeVisible();
  });

  test("Unified Login (/login): all 5 role tabs & input flows", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/login");

    // 1. Admin tab
    await page.getByRole("button", { name: "Admin", exact: true }).click();
    await expect(
      page.getByRole("button", { name: /Sign in with Google/i }),
    ).toBeVisible();
    await page
      .getByPlaceholder("Admin or Super Admin email")
      .fill("qa-admin-none@example.com");
    await page.getByPlaceholder("Password").fill("wrongpass123");
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.getByText(/No account found/i).first()).toBeVisible();

    // 2. Headteacher tab
    await page.getByRole("button", { name: "Headteacher", exact: true }).click();
    await page
      .getByPlaceholder(/email/i)
      .first()
      .fill("qa-head-none@example.com");
    await page.getByPlaceholder(/Password/i).first().fill("wrongpass123");
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText(/No account found/i).first()).toBeVisible();

    // 3. Teacher tab
    await page.getByRole("button", { name: "Teacher", exact: true }).click();
    await page
      .getByPlaceholder(/email/i)
      .first()
      .fill("qa-teacher-none@example.com");
    await page.getByPlaceholder(/Password/i).first().fill("wrongpass123");
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText(/No account found/i).first()).toBeVisible();

    // 4. Student tab
    await page.getByRole("button", { name: "Student", exact: true }).click();
    const schoolCodeInput = page.locator(
      'input[placeholder*="greenwood"], input[placeholder*="school"], input[placeholder*="EIIN"]',
    );
    if (await schoolCodeInput.count()) {
      await schoolCodeInput.first().fill("11111");
    }
    await page.getByPlaceholder(/STU-/i).fill("QA-STU-9999");
    await page.getByPlaceholder(/Password/i).first().fill("wrongpass123");
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(
      page.getByText(/Invalid student ID or password/i).first(),
    ).toBeVisible();

    // 5. Parent tab
    await page.getByRole("button", { name: "Parent", exact: true }).click();
    const phoneInput = page.locator('input[type="tel"]');
    await expect(phoneInput).toBeVisible();
    await phoneInput.fill("01712345678");
    await expect(phoneInput).toHaveValue("01712345678");
    await expect(page.getByRole("button", { name: /Send OTP/i })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test("School-scoped portal (/11111, /11111/login) & legacy /s/11111 redirect", async ({
    page,
  }) => {
    await page.goto("/11111");
    await expect(page).toHaveURL(/\/11111$/);
    await expect(
      page.getByRole("heading", { name: /Andulbaria Secondary School/i }),
    ).toBeVisible();

    await page.goto("/s/11111");
    await expect(page).toHaveURL(/\/11111$/);

    await page.goto("/11111/login");
    await expect(page).toHaveURL(/\/login\?school=11111/);
    await page.getByRole("button", { name: "Student", exact: true }).click();
    await expect(page.getByPlaceholder(/STU-/i)).toBeVisible();
  });

  test("Super Admin Login (/super-admin/login) inputs & error handling", async ({
    page,
  }) => {
    await page.goto("/super-admin/login");
    await expect(
      page.getByRole("button", { name: /Sign in with Google \(Super Admin\)/i }),
    ).toBeVisible();

    await page
      .getByPlaceholder("superadmin@yourdomain.com")
      .fill("qa-super-none@example.com");
    await page.getByPlaceholder("Enter password").fill("wrongpass123");
    await page
      .getByRole("button", { name: /Sign In to Super Admin/i })
      .click();
    await expect(page.getByText(/No account found/i).first()).toBeVisible();
  });

  test("Staff Registration (/register) inputs", async ({ page }) => {
    await page.goto("/register");
    await expect(page.getByPlaceholder("you@school.com")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Continue/i }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: /Verify with Google/i }),
    ).toBeVisible();
  });

  test("Result Lookup: school-locked (?school=...) hides other schools; global (/result-lookup) shows dropdown", async ({
    page,
  }) => {
    await page.goto("/result-lookup?school=11111");
    await expect(
      page.getByRole("heading", {
        name: /Andulbaria Secondary School — Result Portal/i,
      }),
    ).toBeVisible();
    await expect(page.getByRole("combobox")).toHaveCount(2);
    await expect(page.getByText(/BAF Shaheen College/i)).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: /Back to School Portal/i }),
    ).toHaveAttribute("href", "/11111");

    await page.getByLabel(/Guardian Phone Number/i).fill("01700000000");
    await page.getByLabel(/Student ID/i).fill("QA-9999");
    await expect(page.getByRole("button", { name: /^Search$/i })).toBeDisabled();

    await page.goto("/result-lookup");
    await expect(
      page.getByRole("heading", { name: /^School Result Portal$/i }),
    ).toBeVisible();
    await expect(page.getByRole("combobox")).toHaveCount(3);
  });
});

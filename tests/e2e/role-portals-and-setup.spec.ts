import { test, expect, type BrowserContext } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { SignJWT } from "jose";

function loadSessionSecret(): Uint8Array {
  if (process.env.SESSION_SECRET) {
    return new TextEncoder().encode(process.env.SESSION_SECRET);
  }
  for (const file of [".env.local", ".env"]) {
    const full = path.join(process.cwd(), file);
    if (!fs.existsSync(full)) continue;
    const raw = fs.readFileSync(full, "utf8");
    const match = /^SESSION_SECRET\s*=\s*"?([^"\r\n]+)"?/m.exec(raw);
    if (match?.[1]) {
      return new TextEncoder().encode(match[1].trim());
    }
  }
  throw new Error("SESSION_SECRET not found in environment or .env files");
}

async function setTestSessionCookie(
  context: BrowserContext,
  payload: {
    userId: string;
    role: "SUPER_ADMIN" | "ADMIN" | "HEADTEACHER" | "TEACHER" | "STUDENT" | "PARENT";
    authType: "staff" | "student" | "parent";
    schoolId?: string | null;
    schoolSlug?: string | null;
  },
) {
  const secret = loadSessionSecret();
  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(secret);

  await context.addCookies([
    {
      name: "session",
      value: token,
      domain: "localhost",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
}

const ADMIN_SETUP_ROUTES = [
  "/admin/dashboard",
  "/admin/school-setup",
  "/admin/teachers",
  "/admin/students",
  "/admin/classes",
  "/admin/subjects",
  "/admin/exams",
  "/admin/fees",
  "/admin/notices",
  "/admin/routine",
  "/admin/study-year",
  "/admin/exam-grade",
  "/admin/result-making",
  "/admin/carousel",
  "/admin/assign-teachers",
  "/admin/old-students",
  "/admin/renew-students",
];

const HEADTEACHER_ROUTES = [
  "/headteacher/dashboard",
  "/headteacher/attendance",
  "/headteacher/leave",
  "/headteacher/results",
  "/headteacher/teachers",
  "/headteacher/notices",
];

const TEACHER_ROUTES = [
  "/teacher/dashboard",
  "/teacher/attendance",
  "/teacher/check-in",
  "/teacher/exam-marks",
  "/teacher/leave",
  "/teacher/notices",
  "/teacher/routine",
];

const STUDENT_ROUTES = [
  "/student/dashboard",
  "/student/attendance",
  "/student/results",
  "/student/fees",
  "/student/routine",
  "/student/notices",
];

const PARENT_ROUTES = ["/parent/dashboard", "/parent/notices"];

const SUPER_ADMIN_ROUTES = [
  "/super-admin/dashboard",
  "/super-admin/schools",
  "/super-admin/users",
];

test.describe("Role Portals, Setup Pages & RBAC Guards", () => {
  test("Unauthenticated users are redirected to /login from every protected portal", async ({
    page,
  }) => {
    for (const route of [
      "/account",
      "/admin/dashboard",
      "/headteacher/dashboard",
      "/teacher/dashboard",
      "/student/dashboard",
      "/parent/dashboard",
      "/super-admin/dashboard",
    ]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test("Cross-role RBAC redirects enforce strict portal isolation", async ({
    context,
    page,
  }) => {
    await setTestSessionCookie(context, {
      userId: "qa-student-1",
      role: "STUDENT",
      authType: "student",
      schoolId: "qa-school-1",
      schoolSlug: "qa-school",
    });
    await page.goto("/admin/school-setup");
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await setTestSessionCookie(context, {
      userId: "qa-teacher-1",
      role: "TEACHER",
      authType: "staff",
      schoolId: "qa-school-1",
      schoolSlug: "qa-school",
    });
    await page.goto("/super-admin/schools");
    await expect(page).toHaveURL(/\/teacher\/dashboard/);

    await setTestSessionCookie(context, {
      userId: "qa-admin-1",
      role: "ADMIN",
      authType: "staff",
      schoolId: "qa-school-1",
      schoolSlug: "qa-school",
    });
    await page.goto("/super-admin/dashboard");
    await expect(page).toHaveURL(/\/admin\/dashboard/);
  });

  test("All Admin setup & management pages render with zero runtime errors", async ({
    context,
    page,
  }) => {
    test.setTimeout(120_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await setTestSessionCookie(context, {
      userId: "qa-admin-1",
      role: "ADMIN",
      authType: "staff",
      schoolId: "qa-school-1",
      schoolSlug: "qa-school",
    });

    for (const route of ADMIN_SETUP_ROUTES) {
      const res = await page.goto(route);
      expect(res?.status()).toBeLessThan(500);
      await expect(page).toHaveURL(new RegExp(route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    }
    expect(pageErrors).toEqual([]);
  });

  test("All Headteacher, Teacher, Student, Parent & Super Admin routes render cleanly", async ({
    context,
    page,
  }) => {
    test.setTimeout(120_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await setTestSessionCookie(context, {
      userId: "qa-ht-1",
      role: "HEADTEACHER",
      authType: "staff",
      schoolId: "qa-school-1",
      schoolSlug: "qa-school",
    });
    for (const route of HEADTEACHER_ROUTES) {
      const res = await page.goto(route);
      expect(res?.status()).toBeLessThan(500);
    }

    await setTestSessionCookie(context, {
      userId: "qa-teacher-1",
      role: "TEACHER",
      authType: "staff",
      schoolId: "qa-school-1",
      schoolSlug: "qa-school",
    });
    for (const route of TEACHER_ROUTES) {
      const res = await page.goto(route);
      expect(res?.status()).toBeLessThan(500);
    }

    await setTestSessionCookie(context, {
      userId: "qa-student-1",
      role: "STUDENT",
      authType: "student",
      schoolId: "qa-school-1",
      schoolSlug: "qa-school",
    });
    for (const route of STUDENT_ROUTES) {
      const res = await page.goto(route);
      expect(res?.status()).toBeLessThan(500);
    }

    await setTestSessionCookie(context, {
      userId: "+8801700000000",
      role: "PARENT",
      authType: "parent",
      schoolId: "qa-school-1",
      schoolSlug: "qa-school",
    });
    for (const route of PARENT_ROUTES) {
      const res = await page.goto(route);
      expect(res?.status()).toBeLessThan(500);
    }

    await setTestSessionCookie(context, {
      userId: "qa-super-1",
      role: "SUPER_ADMIN",
      authType: "staff",
      schoolId: null,
      schoolSlug: null,
    });
    for (const route of SUPER_ADMIN_ROUTES) {
      const res = await page.goto(route);
      expect(res?.status()).toBeLessThan(500);
    }

    expect(pageErrors).toEqual([]);
  });

  test("Landing page toggles between 2-login controls and Profile + Logout when signed in", async ({
    context,
    page,
  }) => {
    await setTestSessionCookie(context, {
      userId: "qa-buyer-1",
      role: "ADMIN",
      authType: "staff",
      schoolId: null,
      schoolSlug: null,
    });

    await page.goto("/");
    const header = page.locator("header");
    const accountLink = header.getByRole("link", { name: /Buyer Account/i });
    await expect(accountLink).toBeVisible();
    await expect(accountLink).toHaveAttribute("href", "/account");
    const logoutBtn = header.getByRole("button", { name: /Logout/i });
    await expect(logoutBtn).toBeVisible();
    await expect(header.getByRole("link", { name: /Buyer Login/i })).toHaveCount(0);

    // /account Buyer Dashboard renders cleanly even before a school is linked
    const res = await page.goto("/account");
    expect(res?.status()).toBeLessThan(500);
    await expect(
      page.getByRole("heading", { name: /My SaaS Purchases & Schools/i }),
    ).toBeVisible();

    await page.goto("/");
    await logoutBtn.click();
    await expect(header.getByRole("link", { name: /Buyer Login/i })).toBeVisible();
    await expect(header.getByRole("link", { name: /Super Admin/i })).toBeVisible();
  });

  test("School-scoped /[slug]/admin/dashboard keeps slug URL, prefixes sidebar links & blocks cross-school slug access", async ({
    context,
    page,
  }) => {
    await setTestSessionCookie(context, {
      userId: "qa-admin-1",
      role: "ADMIN",
      authType: "staff",
      schoolId: "qa-school-1",
      schoolSlug: "baf-shaheen-college",
    });

    const res = await page.goto("/baf-shaheen-college/admin/dashboard");
    expect(res?.status()).toBeLessThan(500);
    await expect(page).toHaveURL(/\/baf-shaheen-college\/admin\/dashboard$/);
    await expect(
      page.locator('a[href="/baf-shaheen-college/admin/students"]').first(),
    ).toBeVisible();

    // Cross-school slug access redirects back to the session's own school slug
    await page.goto("/other-school/admin/dashboard");
    await expect(page).toHaveURL(/\/baf-shaheen-college\/admin\/dashboard$/);
  });
});

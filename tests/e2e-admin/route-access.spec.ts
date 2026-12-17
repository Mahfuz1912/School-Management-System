// tests/e2e-admin/route-access.spec.ts
// Route-level access tests for all roles, derived from proxy.ts behavior:
// - Tenant-prefixed role URL (/qa-school-a/admin/...): a wrong role is redirected to
//   roleDashboards[role], which is prefixed with the session school slug.
// - Unprefixed role URL (/admin/...): a wrong role is redirected to dashboards[role],
//   which has NO school prefix.
// - A staff or student session on another school's slug is redirected to its own school.
// - PARENT bypasses the cross-school check (design decision, asserted as current behavior).

import { test, expect } from "@playwright/test";

const AUTH_DIR = "tests/e2e-admin/.auth";
const BASE = "/qa-school-a";
const OTHER_BASE = "/qa-school-b";

type RoleName = "ADMIN" | "HEADTEACHER" | "TEACHER" | "STUDENT" | "PARENT";

interface RoleConfig {
  storage: string;
  segment: string; // URL segment of the role portal
  routes: string[]; // routes under the segment, allowed for this role
  dashboardText?: string; // stable dashboard text (taken from the per-role specs)
  dashboardH1?: boolean; // true when the stable text lives in the h1
}

const ROLES: Record<RoleName, RoleConfig> = {
  ADMIN: {
    storage: "admin-a.json",
    segment: "admin",
    routes: [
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
    ],
  },
  HEADTEACHER: {
    storage: "headteacher-a.json",
    segment: "headteacher",
    routes: [
      "/headteacher/dashboard",
      "/headteacher/attendance",
      "/headteacher/leave",
      "/headteacher/results",
      "/headteacher/teachers",
      "/headteacher/notices",
    ],
    dashboardText: "Total Students",
  },
  TEACHER: {
    storage: "teacher-a.json",
    segment: "teacher",
    routes: [
      "/teacher/dashboard",
      "/teacher/attendance",
      "/teacher/check-in",
      "/teacher/exam-marks",
      "/teacher/leave",
      "/teacher/notices",
      "/teacher/routine",
    ],
    dashboardText: "Today's Check-in",
  },
  STUDENT: {
    storage: "student-a.json",
    segment: "student",
    routes: [
      "/student/dashboard",
      "/student/attendance",
      "/student/results",
      "/student/fees",
      "/student/routine",
      "/student/notices",
    ],
    dashboardText: "This Month Attendance",
  },
  PARENT: {
    storage: "parent-a.json",
    segment: "parent",
    routes: ["/parent/dashboard", "/parent/notices"],
    dashboardText: "Parent Dashboard",
    dashboardH1: true,
  },
};

// Admin h1 titles, verified by earlier passing runs (school-setup is under investigation)
const ADMIN_PAGE_TITLES: Record<string, string> = {
  "/admin/dashboard": "QA School A",
  "/admin/school-setup": "School Setup",
  "/admin/teachers": "Staff Management",
  "/admin/students": "Students",
  "/admin/classes": "Classes & Sections",
  "/admin/subjects": "All Subjects",
  "/admin/exams": "Exams",
  "/admin/fees": "Fees & Payments",
  "/admin/notices": "Notice Board",
  "/admin/routine": "Class Routine Builder",
  "/admin/study-year": "Study Year Setup",
  "/admin/exam-grade": "Exam & Grade",
  "/admin/result-making": "Result Making & Tabulation",
  "/admin/carousel": "Carousel Slides",
  "/admin/assign-teachers": "Assign Teachers",
  "/admin/old-students": "Old Students",
  "/admin/renew-students": "Renew Students",
};

const ROLE_NAMES = Object.keys(ROLES) as RoleName[];

for (const role of ROLE_NAMES) {
  const cfg = ROLES[role];

  test.describe(`${role} route access`, () => {
    test.use({ storageState: `${AUTH_DIR}/${cfg.storage}` });

    // ---- allowed routes ----
    for (const route of cfg.routes) {
      test(`${role} can access ${route}`, async ({ page }) => {
        const res = await page.goto(`${BASE}${route}`);
        expect(res?.status()).toBeLessThan(400);
        await expect(page).toHaveURL(
          (url) => url.pathname === `${BASE}${route}`,
        );

        if (role === "ADMIN") {
          await expect(page.locator("h1")).toContainText(
            ADMIN_PAGE_TITLES[route],
          );
        } else if (route.endsWith("/dashboard") && cfg.dashboardText) {
          const target = cfg.dashboardH1
            ? page.locator("h1")
            : page.getByText(cfg.dashboardText).first();
          await expect(target).toContainText(cfg.dashboardText);
        } else {
          await expect(page.locator("h1")).toBeVisible();
        }
      });
    }

    // ---- other roles' portals: tenant-prefixed URL ----
    for (const other of ROLE_NAMES.filter((r) => r !== role)) {
      const otherSegment = ROLES[other].segment;
      test(`${role} on ${BASE}/${otherSegment}/dashboard goes to own school dashboard`, async ({
        page,
      }) => {
        const res = await page.goto(`${BASE}/${otherSegment}/dashboard`);
        expect(res?.status()).toBeLessThan(400);
        const expected = `${BASE}/${cfg.segment}/dashboard`;
        await expect(page).toHaveURL((url) => url.pathname === expected);
      });
    }

    // ---- other roles' portals and super-admin: unprefixed URL ----
    for (const target of [
      ...ROLE_NAMES.filter((r) => r !== role).map((r) => ROLES[r].segment),
      "super-admin",
    ]) {
      test(`${role} on /${target}/dashboard goes to own unprefixed dashboard`, async ({
        page,
      }) => {
        const res = await page.goto(`/${target}/dashboard`);
        expect(res?.status()).toBeLessThan(400);
        const expected = `/${cfg.segment}/dashboard`;
        await expect(page).toHaveURL((url) => url.pathname === expected);
      });
    }

    // ---- cross-school ----
    test(`${role} on another school's slug`, async ({ page }) => {
      const first = cfg.routes[0];
      const res = await page.goto(`${OTHER_BASE}${first}`);
      expect(res?.status()).toBeLessThan(400);
      if (role === "PARENT") {
        // proxy.ts skips the cross-school check for PARENT: the URL stays on school B.
        // Data isolation then depends on /api/parent/* scoping by guardian phone.
        await expect(page).toHaveURL(
          (url) => url.pathname === `${OTHER_BASE}${first}`,
        );
      } else {
        await expect(page).toHaveURL(
          (url) => url.pathname === `${BASE}${first}`,
        );
      }
    });
  });
}

// ---- API: authenticated, exact status ----
const API_CASES: Array<{ role: RoleName; endpoints: string[] }> = [
  {
    role: "ADMIN",
    endpoints: [
      "/api/admin/dashboard",
      "/api/admin/students",
      "/api/admin/teachers",
    ],
  },
  {
    role: "HEADTEACHER",
    endpoints: ["/api/headteacher/dashboard", "/api/headteacher/teachers"],
  },
  {
    role: "TEACHER",
    endpoints: ["/api/teacher/dashboard", "/api/teacher/assignments"],
  },
  {
    role: "STUDENT",
    endpoints: ["/api/student/dashboard", "/api/student/results"],
  },
  { role: "PARENT", endpoints: ["/api/parent/students"] },
];

for (const { role, endpoints } of API_CASES) {
  test.describe(`${role} API with cookie`, () => {
    test.use({ storageState: `${AUTH_DIR}/${ROLES[role].storage}` });
    for (const endpoint of endpoints) {
      test(`GET ${endpoint} returns 200`, async ({ request }) => {
        const res = await request.get(endpoint);
        expect(res.status()).toBe(200);
      });
    }
  });
}

// ---- API: no cookie. A separate describe with an EMPTY storageState is required,
// because the `request` fixture inherits the cookie from test.use({ storageState }). ----
test.describe("API without cookie", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const { endpoints } of API_CASES) {
    for (const endpoint of endpoints) {
      test(`GET ${endpoint} without cookie is 401 or 403`, async ({
        request,
      }) => {
        const res = await request.get(endpoint);
        expect([401, 403]).toContain(res.status());
      });
    }
  }

  // proxy.ts skips every path that contains a dot, so handlers must enforce auth themselves.
  // 404/405 only mean "no GET handler on that path"; 200 or 5xx would be a finding.
  for (const probe of ["/api/admin/students/x.y", "/api/admin/teachers/x.y"]) {
    test(`GET ${probe} without cookie does not leak data`, async ({
      request,
    }) => {
      const res = await request.get(probe);
      expect([401, 403, 404, 405]).toContain(res.status());
    });
  }
});

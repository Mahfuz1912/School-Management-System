import { defineConfig, devices } from "@playwright/test";

// Live smoke config: runs ONLY live-smoke.spec.ts.
// Run with: npx playwright test -c tests/e2e/playwright.live.config.ts
// BASE_URL overrides the target (e.g. BASE_URL=http://localhost:3000).
const BASE_URL =
  process.env.BASE_URL ?? "https://school-management-system-tawny-two.vercel.app";

export default defineConfig({
  testDir: ".",
  testMatch: "live-smoke.spec.ts",
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  retries: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] } },
  ],
});

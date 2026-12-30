import { defineConfig, devices } from "@playwright/test"
import { TEST_PORT } from "./scripts/test-server.mjs"

const testUrl = `http://localhost:${TEST_PORT}`

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // * Private-repo CI runners have 2 vCPUs; Playwright's CI default is 1 worker.
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? "line" : "html",
  use: {
    baseURL: testUrl,
    trace: "on-first-retry",
  },
  // * Always tests the current build: locally it builds first; CI builds once, earlier in
  //   the same job, so the timeout there only covers server startup.
  // ! Never reuse a running server — it could serve an older build or another project.
  webServer: {
    command: `node scripts/test-server.mjs preview${process.env.CI ? "" : " --build"}`,
    url: testUrl,
    reuseExistingServer: false,
    timeout: 180_000,
  },
  // * Tests tagged `@layout` check markup / CSS / breakpoint behaviour that does not
  //   depend on the browser engine, so they run on Chromium only. Engine-dependent
  //   tests (fonts, scroll-driven support, forms, JS components) stay untagged and
  //   run everywhere. See CONTRIBUTING.md → "Testing".
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
      grepInvert: /@layout/,
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
      grepInvert: /@layout/,
    },
  ],
})

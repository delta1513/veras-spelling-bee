import { defineConfig, devices } from "@playwright/test";

// PW_PORT lets several checkouts run the suite side by side.
const PORT = Number(process.env.PW_PORT ?? 3100);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // The tests mostly wait on animations, not the CPU, so use every core.
  workers: "100%",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      // Vera plays on an iPad held in landscape, so this is the primary target.
      // Only Chromium is installed here and in CI, so the iPad profile runs on
      // it. The layout depends on viewport size, not on the browser engine.
      name: "ipad-landscape",
      use: {
        ...devices["iPad (gen 6) landscape"],
        defaultBrowserType: "chromium",
        viewport: { width: 1024, height: 768 },
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      // A phone is the secondary check: the game must still work one-handed.
      name: "phone",
      use: { ...devices["Pixel 7"] },
    },
  ],
  // Building and serving out/ means every test run also proves the static
  // export works exactly as it will when hosted.
  webServer: {
    command: `npm run build && npx serve out -l ${PORT} --no-clipboard`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});

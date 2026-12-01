import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  testMatch: "**/*.pw.ts",
  fullyParallel: false,
  use: {
    baseURL: "http://localhost:3107",
    channel: "chrome",
    viewport: null,
    trace: "retain-on-failure"
  },
  webServer: {
    command: "npm run dev -- --port 3107",
    url: "http://localhost:3107/text",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  }
});

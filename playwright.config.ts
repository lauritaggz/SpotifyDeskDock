import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 2 : 0,
  ...(process.env["CI"] ? { workers: 1 } : {}),
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "on-first-retry",
    locale: "es-ES",
    serviceWorkers: "block",
  },
  webServer: {
    command: "npm run build && npm run preview -- --host 127.0.0.1 --port 4173",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...process.env,
      VITE_DATA_MODE: "mock",
      VITE_ENABLE_MOCKS: "true",
      VITE_SPOTIFY_CLIENT_ID: "e2e-test-client-id-0001",
      VITE_SPOTIFY_REDIRECT_URI: "http://127.0.0.1:4173/callback",
      VITE_ENABLE_E2E_OVERRIDES: "true",
      VITE_ENABLE_DEBUG_PANEL: "false",
    },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});

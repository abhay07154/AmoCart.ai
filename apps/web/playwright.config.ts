import { defineConfig } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const viewports = { desktop: { width: 1440, height: 900 }, tablet: { width: 768, height: 1024 }, mobile: { width: 390, height: 844 } };

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: base, channel: "chrome", trace: "retain-on-failure" },
  projects: Object.entries(viewports).map(([name, viewport]) => ({ name, use: { viewport } })),
  // Local runs reuse servers you already started. CI starts all three (see .github/workflows/ci.yml).
  webServer: process.env.CI ? [
    { command: "../../services/api/.venv/bin/uvicorn amocart_api.main:app --factory --port 8000", cwd: "../../services/api", url: "http://127.0.0.1:8000/healthz" },
    { command: "../../.venv/bin/flask --app catalog_app run --port 5312", cwd: "../..", url: "http://127.0.0.1:5312/healthz", env: { AMOCART_FREE_ONLY: "1" } },
    { command: "npm run start", url: base },
  ] : undefined,
});

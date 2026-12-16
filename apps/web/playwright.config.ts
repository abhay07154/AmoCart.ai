import { defineConfig } from "@playwright/test";

// Ports default to the usual dev ports and can be moved (for example to run next to servers that are already up).
const webPort = process.env.AMO_WEB_PORT ?? "3000", apiPort = process.env.AMO_API_PORT ?? "8000", legacyPort = process.env.AMO_LEGACY_PORT ?? "5312";
const base = process.env.BASE_URL ?? `http://127.0.0.1:${webPort}`;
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
    { command: `.venv/bin/uvicorn amocart_api.main:app --factory --port ${apiPort}`, cwd: "../../services/api", url: `http://127.0.0.1:${apiPort}/healthz` },
    { command: `.venv/bin/flask --app catalog_app run --port ${legacyPort}`, cwd: "../..", url: `http://127.0.0.1:${legacyPort}/healthz`, env: { AMOCART_FREE_ONLY: "1" } },
    { command: `npx next start --port ${webPort}`, url: base },
  ] : undefined,
});

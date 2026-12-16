import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const SHOTS = join(process.cwd(), "..", "..", "docs", "screens", "after-nextjs");
const themes = ["dark", "light"] as const;

async function open(page: Page, theme: (typeof themes)[number], path = "/") {
  await page.addInitScript((t) => { try { localStorage.setItem("amocart-theme", t); } catch { /* ignore */ } }, theme);
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

for (const theme of themes) {
  test.describe(`Discover (${theme})`, () => {
    test("renders hero, pipeline and honestly labelled products", async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      await open(page, theme);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Point at anything in a video");
      await expect(page.getByRole("button", { name: /search the catalog for headphones/i })).toBeVisible();
      await expect(page.locator("article")).toHaveCount(12);
      const badges = await page.locator("article [data-kind]").evaluateAll((els) => els.map((e) => e.getAttribute("data-kind")));
      expect(badges.length).toBe(12);
      expect(badges.every((k) => k === "demo" || k === "historical")).toBe(true);
      await page.getByRole("button", { name: "Compare", exact: true }).first().isVisible().catch(() => undefined);
      expect(errors, errors.join("\n")).toEqual([]);
    });

    test("has no horizontal overflow", async ({ page }) => {
      await open(page, theme);
      await page.locator("article").first().waitFor();
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over).toBeLessThanOrEqual(0);
    });

    test("pipeline steps are interactive", async ({ page }) => {
      await open(page, theme);
      await page.getByRole("button", { name: "Identify" }).click();
      await expect(page.getByRole("status").filter({ hasText: "MobileNet" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Identify" })).toHaveAttribute("aria-pressed", "true");
    });

    test("captures screenshots", async ({ page }, info) => {
      mkdirSync(SHOTS, { recursive: true });
      await open(page, theme);
      await page.locator("article").first().waitFor();
      await page.waitForTimeout(1600);
      await page.screenshot({ path: join(SHOTS, `discover-${info.project.name}-${theme}.png`), fullPage: false });
    });
  });
}

test("theme choice persists across reloads", async ({ page }) => {
  await page.goto("/");
  const before = await page.locator("html").getAttribute("data-theme");
  await page.getByRole("button", { name: /switch to (light|dark) mode/i }).click();
  const after = before === "dark" ? "light" : "dark";
  await expect(page.locator("html")).toHaveAttribute("data-theme", after);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", after);
});

test("search filters the catalog and shows an honest empty state", async ({ page }) => {
  await open(page, "dark");
  await page.getByRole("button", { name: "Filters" }).click();
  await page.getByPlaceholder(/beach bag/i).fill("lamp");
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.locator("article")).toContainText("Lamp");
  await page.getByPlaceholder(/beach bag/i).fill("zzzz nothing");
  await expect(page.getByText("Nothing fits yet")).toBeVisible();
});

test("saving a product persists through the legacy library", async ({ page }) => {
  await open(page, "dark");
  const first = page.locator("article").first();
  const name = (await first.locator("h3").innerText()).trim();
  const heart = first.getByRole("button", { name: new RegExp(`(save|remove) ${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i") });
  const was = await heart.getAttribute("aria-pressed");
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", was === "true" ? "false" : "true");
  await page.waitForTimeout(600);
  await page.reload();
  const again = page.locator("article").first().getByRole("button", { name: /(save|remove)/i });
  await expect(again).toHaveAttribute("aria-pressed", was === "true" ? "false" : "true");
  await again.click(); // restore the original state
  await expect(again).toHaveAttribute("aria-pressed", was ?? "false");
});

test("navigation reaches rebuilt and legacy routes", async ({ page }) => {
  await open(page, "dark");
  const nav = page.getByRole("navigation", { name: page.viewportSize()!.width < 1024 ? "Primary" : "Main" });
  await nav.getByRole("link", { name: "Compare" }).click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(nav.getByRole("link", { name: "Compare" })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Lens" }).click();
  await expect(page).toHaveURL(/\/lens$/);
  await expect(page).toHaveTitle(/Video Lens/);
});

test("command palette opens with Ctrl+K and navigates", async ({ page }) => {
  await open(page, "dark");
  await page.keyboard.press("Control+k");
  const input = page.getByPlaceholder("Search pages and actions");
  await expect(input).toBeVisible();
  await input.fill("studio");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/studio$/);
});

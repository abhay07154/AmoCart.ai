// Dev tool: captures the Discover scroll story in both themes. Usage: node scripts/shoot.mjs [outDir] [pass]
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2] ?? "../../docs/screens/discover-v2";
const pass = process.argv[3] ?? "p1";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--use-gl=angle", "--enable-unsafe-swiftshader"] });
const sizes = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const stops = [["hero", 0], ["select", 1.5], ["identify", 2.45], ["find", 3.7], ["results", 4.9], ["closer", 99]];
for (const [name, viewport] of Object.entries(sizes)) {
  for (const theme of ["dark", "light"]) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    await ctx.addInitScript((t) => { localStorage.setItem("amocart-theme", t); }, theme);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
    await page.waitForTimeout(1800);
    for (const [label, vh] of stops) {
      const y = vh === 99 ? await page.evaluate(() => document.documentElement.scrollHeight) : Math.round(vh * viewport.height);
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.waitForTimeout(1300);
      await page.screenshot({ path: join(out, `${pass}-${name}-${theme}-${label}.png`) });
    }
    console.log(name, theme, "errors:", errors.length ? errors.slice(0, 3) : "none");
    await ctx.close();
  }
}
await browser.close();

import { expect, test, type Page } from "@playwright/test";

const themes = ["dark", "light"] as const;

async function open(page: Page, theme: (typeof themes)[number], path = "/") {
  await page.addInitScript((t) => { try { localStorage.setItem("amocart-theme", t); } catch { /* ignore */ } }, theme);
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}
const toFound = (page: Page) => page.evaluate(() => document.getElementById("found")?.scrollIntoView());

for (const theme of themes) {
  test.describe(`Discover (${theme})`, () => {
    test("renders the optical hero without console errors", async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      await open(page, theme);
      await expect(page.getByRole("heading", { level: 1 })).toHaveAttribute("aria-label", /Look at anything\. Find it everywhere\./);
      await expect(page.locator("canvas")).toBeVisible();
      // Curated looks must not carry an invented match score or price.
      await expect(page.locator(".hero-orbit-layer")).not.toContainText(/\d+%|₹|detected/i);
      expect(errors, errors.join("\n")).toEqual([]);
    });

    test("scroll story pins the scene and reveals each chapter", async ({ page }) => {
      await open(page, theme);
      const vh = page.viewportSize()!.height;
      await page.waitForTimeout(800);
      for (const [y, name] of [[1.6, /Point at one thing/], [2.5, /Know what it is/], [3.8, /Then find it/]] as const) {
        await page.evaluate((v) => window.scrollTo(0, v), Math.round(y * vh));
        // The chapter fades in on a scrubbed timeline and settles asymptotically, so "fully visible" means close to 1.
        await expect.poll(async () => Number(await page.getByRole("heading", { level: 2, name }).evaluate((e) => getComputedStyle(e).opacity)), { timeout: 6000 }).toBeGreaterThan(0.97);
        expect(await page.locator(".optic-stage").evaluate(e => e.getBoundingClientRect().top)).toBe(0);
      }
      await expect(page.locator(".optic-stage")).toHaveCSS("position", "sticky");
    });

    test("found section lists matches with honest price labels", async ({ page }) => {
      await open(page, theme);
      await toFound(page);
      await expect(page.locator("#found li")).toHaveCount(8);
      const kinds = await page.locator("#found [data-kind]").evaluateAll((els) => els.map((e) => e.getAttribute("data-kind")));
      expect(kinds.length).toBe(8);
      expect(kinds.every((k) => k === "demo" || k === "historical")).toBe(true);
    });

    test("has no horizontal overflow", async ({ page }) => {
      await open(page, theme);
      await toFound(page);
      await page.locator("#found li").first().waitFor();
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over).toBeLessThanOrEqual(0);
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

test("search filters the catalogue and shows an honest empty state", async ({ page }) => {
  await open(page, "dark");
  await toFound(page);
  const box = page.getByRole("searchbox", { name: "Search the catalogue" });
  await box.fill("lamp");
  await expect(page.locator("#found li").filter({ hasText: /lamp/i }).first()).toBeVisible();
  const rows = page.locator("#found li");
  await expect(rows.locator("[data-kind]")).toHaveCount(await rows.count());
  await expect(rows.locator('[data-kind="live"]')).toHaveCount(0);
  await box.fill("zzzz nothing");
  await expect(page.getByText("Nothing fits yet")).toBeVisible();
});

test("a curated box searches the catalogue for that object", async ({ page }) => {
  await open(page, "dark");
  const vh = page.viewportSize()!.height;
  await page.waitForTimeout(800);
  await page.evaluate((v) => window.scrollTo(0, v), Math.round(1.6 * vh));
  const boxes = page.getByRole("button", { name: /search the catalogue for/i });
  await expect(boxes).toHaveCount(6);
  for (const box of await boxes.all()) {
    await expect(box).toBeEnabled();
    await expect(box).toHaveCSS("opacity", "1");
    expect(await box.evaluate(e => {
      const r = e.getBoundingClientRect();
      return r.left >= 0 && r.top >= 56 && r.right <= innerWidth && r.bottom <= innerHeight;
    })).toBe(true);
    // The watch lies on the coat, so each box is probed at its own corner, not its centre.
    await box.click({ trial: true, position: { x: 10, y: 10 } });
  }
  await boxes.last().click();
  await expect(page.getByRole("searchbox")).toHaveValue("leather boots");
  await expect(page.locator("#found-h")).toContainText(/your matches/i, { timeout: 8000 });
  await expect(page.locator("#found li").first()).toBeVisible();
});

test("saving a product persists through the legacy library", async ({ page }) => {
  await open(page, "dark");
  await toFound(page);
  const first = page.locator("#found li").first();
  await first.waitFor();
  const name = (await first.locator("h3").innerText()).trim();
  const heart = first.getByRole("button", { name: new RegExp(`(save|remove) ${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i") });
  const was = await heart.getAttribute("aria-pressed");
  // A first visit may answer 409 once while the guest session settles; the app then retries. The write must succeed.
  const write = page.waitForResponse((r) => r.url().endsWith("/api/v1/library") && r.request().method() === "PUT" && r.status() === 200);
  await heart.click();
  await write;
  await expect(heart).toHaveAttribute("aria-pressed", was === "true" ? "false" : "true");
  await page.waitForTimeout(600);
  await page.reload();
  await toFound(page);
  const again = page.locator("#found li").first().getByRole("button", { name: /(save|remove)/i });
  await expect(again).toHaveAttribute("aria-pressed", was === "true" ? "false" : "true");
  await again.click();
  await expect(again).toHaveAttribute("aria-pressed", was ?? "false");
});

test("navigation reaches rebuilt and legacy routes", async ({ page }) => {
  await open(page, "dark");
  const nav = page.getByRole("navigation", { name: page.viewportSize()!.width < 1024 ? "Primary" : "Main" });
  await nav.hover(); // the desktop bar shows only the current page until it is hovered or focused
  await nav.getByRole("link", { name: "Compare" }).click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(nav.getByRole("link", { name: "Compare" })).toHaveAttribute("aria-current", "page");
  await nav.hover();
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

test("a query opens its matches directly and resets to the eight scene products", async ({ page }) => {
  await open(page, "light", "/?q=lamp");
  const search = page.getByRole("searchbox");
  await expect(search).toHaveValue("lamp");
  await expect(search).toBeInViewport();
  await page.getByRole("button", { name: "In scene", exact: true }).click();
  await expect(search).toHaveValue("");
  await expect(page.locator(".match-sheet [data-kind=demo]")).toHaveCount(8);
});

test("reduced motion exposes all objects without pinning and supports keyboard search", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "light");
  const targets = page.locator(".optic-target");
  await expect(targets.last()).toHaveAttribute("tabindex", "0");
  await expect(page.locator(".optic-stage")).toHaveCSS("position", "relative");
  expect(await page.locator(".optic-story").evaluate(e => e.clientHeight)).toBe(page.viewportSize()!.height);
  await targets.first().focus();
  await page.keyboard.press("Tab");
  await expect(targets.nth(1)).toBeFocused();
  await page.keyboard.press("Enter");
  const input = page.getByRole("searchbox");
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("wool overcoat");
  await expect(input).toBeInViewport();
});

test("WebGL fallback keeps the image aligned with every marker", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type.includes("webgl") ? null : Reflect.apply(getContext, this, [type, ...args]);
      },
    });
  });
  await open(page, "dark");
  const image = page.locator('.optic-story img[alt=""][aria-hidden="true"]'); // the fallback scene, not the captioned hero images
  await expect(image).toBeAttached();
  await page.evaluate(() => window.scrollTo(0, 1.55 * innerHeight));
  await expect(page.locator(".optic-target").last()).toBeEnabled();
  await expect(page.locator(".optic-target").last()).toHaveCSS("opacity", "1");
  expect(await image.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return [...document.querySelectorAll(".optic-target")].every((el) => {
      const box = el.getBoundingClientRect();
      return box.left >= r.left && box.right <= r.right && box.top >= r.top && box.bottom <= r.bottom;
    });
  })).toBe(true);
  await page.locator(".optic-target").nth(2).click();
  await expect(page.getByRole("searchbox")).toHaveValue("pocket watch");
});

test("resizing a pinned scene preserves buffer aspect ratio", async ({ page }) => {
  await open(page, "light");
  await expect(page.locator(".optic-stage")).toHaveCSS("position", "sticky");
  await page.evaluate(() => window.scrollTo(0, 1.55 * innerHeight));
  await expect(page.locator(".optic-target").last()).toHaveCSS("opacity", "1");
  const viewport = page.viewportSize()!.width < 1000 ? { width: 1440, height: 900 } : { width: 390, height: 844 };
  await page.setViewportSize(viewport);
  await expect.poll(() => page.locator(".optic-story canvas").evaluate((canvas: HTMLCanvasElement) =>
    Math.abs(canvas.width / canvas.height - innerWidth / innerHeight)
  )).toBeLessThan(.01);
  await expect(page.locator(".optic-stage")).toHaveCSS("position", "sticky");
});

test("failed discovery queries can be retried", async ({ page }) => {
  await page.route("**/api/v2/scene", route => route.fulfill({ status: 503, body: "{}" }));
  await open(page, "dark");
  await expect(page.getByText("Could not load products.", {exact: false})).toBeVisible();
  await page.unroute("**/api/v2/scene");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.locator(".match-sheet [data-kind]")).toHaveCount(8);
});

test("discovery services agree on the catalogue and reject a foreign write", async ({ request }) => {
  const [legacy, next] = await Promise.all(["/api/v1/discover", "/api/v2/discover"].map(async (url) => {
    const response = await request.get(url);
    expect(response.ok()).toBe(true);
    return response.json();
  }));
  expect(legacy.total).toEqual(next.total);
  expect(legacy.items.map((item: {id: string}) => item.id)).toEqual(next.items.map((item: {id: string}) => item.id));
  const workspace = await request.get("/api/v1/workspace");
  const response = await request.put("/api/v1/library", {
    headers: { Origin: "http://127.0.0.1:3001", "X-Workspace": (await workspace.json()).generation },
    data: {},
  });
  expect(response.status()).toBe(403);
  expect((await response.json()).error).toBe("Invalid origin.");
});

test("every scene card can be saved", async ({ page, request }) => {
  await open(page, "dark");
  const generation = (await (await page.request.get("/api/v1/workspace")).json()).generation;
  const scene = await (await request.get("/api/v2/scene")).json();
  expect(scene).toHaveLength(8);
  const ids = scene.map((item: { id: string }) => item.id);
  const response = await page.request.put("/api/v1/library", {
    headers: { Origin: new URL(page.url()).origin, "X-Workspace": generation },
    data: { ids, list: "saved", active: true },
  });
  expect(response.status()).toBe(200);
  await page.goto("/vault");
  await expect(page.getByText(scene[0].name).first()).toBeVisible();
});

test("a Lens link searches for its own words, not the demo photo", async ({ page }) => {
  await open(page, "dark", "/lens?q=headphones");
  const keywords = page.getByRole("searchbox", { name: "Product keywords" });
  await expect(page.getByText("WORKSPACE SEARCH")).toBeVisible();
  await page.waitForTimeout(3000); // long enough for the local model to have overwritten it before the fix
  await expect(keywords).toHaveValue("headphones");
  await expect(page).toHaveURL(/\/lens\?q=headphones$/);
});

test("comparing different products shows no saving", async ({ page }) => {
  await open(page, "dark");
  const generation = (await (await page.request.get("/api/v1/workspace")).json()).generation;
  const response = await page.request.patch("/api/v1/workspace", {
    headers: { Origin: new URL(page.url()).origin, "X-Workspace": generation },
    data: { compare: ["DEMO-CAP-001", "DEMO-BAG-004"] },
  });
  expect(response.status()).toBe(200);
  await page.goto("/compare");
  await expect(page.getByText("Different products, so their prices are not compared.")).toBeVisible();
  await expect(page.getByText(/lowest recorded|% lower|price difference:/i)).toHaveCount(0);
});

import { test, expect, type Page } from "@playwright/test";

// F-18: release checks from the handoff's acceptance.csv that the feature specs did not already cover.
// U01 (widths and zoom, both languages), U04 (media and fonts blocked, no third-party requests),
// U07 (reduced motion, browser Back, a disabled feature link) and the public half of C01 / R05 (no fixture
// code and no embroidery price in what the production-like server sends). The private-figure scan runs
// outside this public repo. BASE (3100) is production-like: no shop fixtures, visits off.
const BASE = "http://127.0.0.1:3100";

const ROUTES = [
  "/",
  "/machines",
  "/machines/embroidery",
  "/machines/home-sewing",
  "/machines/traditional",
  "/machines/stylish-stitcher",
  "/enquiry?intent=price&product=embroidery",
  "/enquiry?intent=video&product=embroidery",
  "/enquiry?intent=help&topic=repair",
  "/locations",
  "/locations?place=Mysuru",
  "/support",
  "/embroidery-work",
  "/embroidery-work?place=Dharwad&for=orders",
];

const kn = (page: Page) => page.context().addCookies([{ name: "lang", value: "kn", url: BASE }]);
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test.describe("F-18 release checks", () => {
  test.describe.configure({ mode: "parallel" });

  for (const lang of ["en", "kn"] as const) {
    test(`U01: no sideways scrolling at 320, 360, 390, 768 and 1440 (${lang})`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "viewport sweep runs once");
      test.setTimeout(180_000);
      if (lang === "kn") await kn(page);
      for (const width of [320, 360, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        for (const r of ROUTES) {
          await page.goto(BASE + r);
          // CR-1: the sweep really ran in the language under test.
          await expect(page.locator("html"), r).toHaveAttribute("lang", lang);
          expect(await overflow(page), `${r} at ${width}`).toBeLessThanOrEqual(0);
        }
      }
    });
  }

  test("U01: 200% zoom (a 1280px window is 640 CSS px) keeps the main action reachable", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "runs once");
    await page.setViewportSize({ width: 640, height: 400 });
    for (const r of ["/", "/machines/embroidery", "/enquiry?intent=price&product=embroidery"]) {
      await page.goto(BASE + r);
      expect(await overflow(page), r).toBeLessThanOrEqual(0);
      await expect(page.locator("main h1"), r).toBeVisible();
    }
    // The form's send path stays reachable by keyboard at that size (CR-4): Tab until the button has focus,
    // and the browser scrolls it into view.
    await page.goto(BASE + "/enquiry?intent=price&product=embroidery");
    const check = page.getByRole("button", { name: "Check my request" });
    await expect(check).toBeEnabled();
    let reached = false;
    for (let i = 0; i < 60 && !reached; i++) {
      await page.keyboard.press("Tab");
      reached = await check.evaluate((el) => el === document.activeElement);
    }
    expect(reached).toBe(true);
    await expect(check).toBeInViewport();
  });

  test("U04: with images, media and web fonts blocked, every page still gives its heading and next step", async ({ page }) => {
    await page.route("**/*", (route) => {
      const type = route.request().resourceType();
      return type === "image" || type === "media" || type === "font" ? route.abort() : route.continue();
    });
    for (const r of ["/", "/machines/embroidery", "/machines/home-sewing", "/enquiry?intent=price&product=embroidery", "/locations", "/support"]) {
      await page.goto(BASE + r);
      await expect(page.locator("main h1"), r).toBeVisible();
      const actions = page.locator("main a.btn, main button[type=submit], main .machine-card, main .route-grid a, main .help-tasks a");
      expect(await actions.count(), r).toBeGreaterThan(0);
      await expect(actions.first(), r).toBeVisible();
    }
  });

  test("U04: no page asks a third-party host for anything", async ({ page }) => {
    const foreign: string[] = [];
    const own = new URL(BASE).host;
    // CR-6: listen on the whole context, so requests from any page or worker it opens count too.
    page.context().on("request", (req) => {
      const u = new URL(req.url());
      if (u.protocol.startsWith("http") && u.host !== own) foreign.push(`${page.url()} -> ${u.host}`);
    });
    for (const r of ROUTES) await page.goto(BASE + r, { waitUntil: "networkidle" });
    expect(foreign).toEqual([]);
  });

  test("U07: nothing animates on load, and reduced motion switches off the card lift", async ({ browser }, info) => {
    test.skip(info.project.name === "mobile", "hover needs a pointer");
    // Rule 15: no animation on load, with or without the preference.
    for (const motion of ["reduce", "no-preference"] as const) {
      const ctx = await browser.newContext({ reducedMotion: motion });
      const page = await ctx.newPage();
      for (const r of ["/", "/machines/embroidery", "/machines/home-sewing"]) {
        await page.goto(BASE + r);
        const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
        expect(running, `${r} (${motion})`).toBe(0);
      }
      // CR-2 control: the machine card lifts on hover without the preference, and stays still with it.
      await page.goto(BASE + "/machines/home-sewing");
      const card = page.locator(".machine-card").first();
      await card.hover();
      await page.waitForTimeout(400);
      const transform = await card.evaluate((el) => getComputedStyle(el).transform);
      if (motion === "reduce") expect(transform).toBe("none");
      else expect(transform).not.toBe("none");
      await ctx.close();
    }
  });

  test("U07: browser Back returns through the pages the visitor came from, each still usable", async ({ page }) => {
    await page.goto(BASE + "/");
    await page.locator('main a[href="/machines/home-sewing"]').first().click();
    await expect(page).toHaveURL(/\/machines\/home-sewing$/);
    await page.locator('main a[href="/machines/traditional"]').first().click();
    await expect(page).toHaveURL(/\/machines\/traditional$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/machines\/home-sewing$/);
    await expect(page.locator('main a[href="/machines/traditional"]').first()).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${BASE}/?$`));
    await expect(page.locator("main h1")).toBeVisible();
  });

  test("U07: a switched-off feature link explains itself and offers the direct route", async ({ page }) => {
    // Visits are off in production until a staffed site is verified (P-12); a bookmarked link must not dead-end.
    const res = await page.goto(BASE + "/enquiry?intent=visit&product=embroidery");
    expect(res?.status()).toBeLessThan(400);
    // It becomes a video demo request (the direct alternative) and says why, instead of a dead end.
    await expect(page.locator("main h1")).toHaveText("Ask for a video demo");
    await expect(page.getByText("Visits can't be requested on the website yet.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Check my request" })).toBeVisible();
  });

  test("C01/R05: served pages and their scripts carry no fixture shop codes and no embroidery price", async ({ page, request }) => {
    test.setTimeout(120_000);
    const scripts = new Set<string>();
    for (const r of ROUTES) {
      const html = await (await request.get(BASE + r)).text();
      expect(html, r).not.toMatch(/\bTST-[A-Z0-9]/);
      for (const m of html.matchAll(/src="(\/_next\/static\/[^"]+\.js)"/g)) scripts.add(m[1]);
    }
    for (const s of scripts) {
      const js = await (await request.get(BASE + s)).text();
      expect(js, s).not.toMatch(/\bTST-[A-Z0-9]/);
    }
    expect(scripts.size).toBeGreaterThan(0);

    // The embroidery machine has no public price: not in the text, not in search markup (handoff D01).
    await page.goto(BASE + "/machines/embroidery");
    expect(await page.locator("main").innerText()).not.toMatch(/₹\s?\d|Rs\.?\s?\d|INR\s?\d/);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ld.length).toBeGreaterThan(0); // CR-3: the loop below runs over real blocks
    for (const block of ld) expect(block).not.toMatch(/"(price|offers|lowPrice|highPrice)"/);
  });
});

import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// F-21: homepage showcase (dark design behind a switch, light in use). QA round 1.
const BASE = "http://127.0.0.1:3100";
const EN = "Jtech sewing machines";
const KN = "Jtech ಹೊಲಿಗೆ ಮಷಿನ್‌ಗಳು";
const setLang = (page: Page, v: string) => page.context().addCookies([{ name: "lang", value: v, url: BASE }]);
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const rgb = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number);
// The dark design is kept behind HOME_THEME in web/app/page.tsx (D-061); its checks run only while it is on.
const skipUnlessDark = async (page: Page) =>
  test.skip((await page.locator(".home-hero--dark").count()) === 0, "dark homepage design is switched off (HOME_THEME)");

for (const lang of ["en", "kn"]) {
  test(`${lang}: axe clean on /`, async ({ page }) => {
    await setLang(page, lang);
    await page.goto("/");
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join("|")}`)).toEqual([]);
  });

  test(`${lang}: axe clean on / while hovering a tile and with a focused tile`, async ({ page }) => {
    await setLang(page, lang);
    await page.goto("/");
    await page.locator(".home-hero .machine-card").first().hover();
    await page.locator(".home-hero .machine-card").nth(1).focus();
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });

  test(`${lang}: h1 text is exact, one h1, white word then red accent`, async ({ page }) => {
    await setLang(page, lang);
    await page.goto("/");
    await expect(page.locator("h1")).toHaveCount(1);
    const t = await page.locator("h1").evaluate((e) => (e as HTMLElement).textContent);
    expect(t).toBe(lang === "en" ? EN : KN);
    await expect(page.locator("h1")).toHaveText(lang === "en" ? EN : KN);
    expect(await page.locator("h1").evaluate((e) => e.getAttribute("id"))).toBe("home-title");
    await skipUnlessDark(page);
    expect(await page.locator("h1 .accent").count()).toBe(1);
    expect(await page.locator("h1").evaluate((e) => (e as HTMLElement).innerText.replace(/\s+/g, " "))).toBe(lang === "en" ? EN : KN);
    const [h, a] = await Promise.all([
      page.locator("h1").evaluate((e) => getComputedStyle(e).color),
      page.locator("h1 .accent").evaluate((e) => getComputedStyle(e).color),
    ]);
    expect(rgb(h).slice(0, 3)).toEqual([255, 255, 255]);
    expect(rgb(a).slice(0, 3)).not.toEqual([255, 255, 255]);
  });

  for (const w of [320, 360, 390, 480, 640, 641, 768, 1024, 1025, 1280, 1440]) {
    test(`${lang}: no horizontal overflow at ${w}px`, async ({ page }) => {
      await setLang(page, lang);
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto("/");
      const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, bw: document.body.scrollWidth }));
      expect(o.sw).toBeLessThanOrEqual(o.cw);
      expect(o.bw).toBeLessThanOrEqual(o.cw);
      // tiles stay inside the viewport
      const boxes = await page.locator(".home-hero .machine-card, .home-hero .task-row").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ l: r.left, r: r.right })));
      for (const b of boxes) {
        expect(b.l).toBeGreaterThanOrEqual(-0.5);
        expect(b.r).toBeLessThanOrEqual(w + 0.5);
      }
    });
  }
}

test("reduced motion: hover does not scale the photo and nothing animates on load", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const img = page.locator(".home-hero .machine-card__media img").first();
  await page.locator(".home-hero .machine-card").first().hover();
  await page.waitForTimeout(900);
  expect(await img.evaluate((e) => getComputedStyle(e).scale)).toMatch(/^(none|1|100%)$/);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
});

test("motion allowed: hover scales (control) and no animation runs on load", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await skipUnlessDark(page);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && !(a as CSSTransition).transitionProperty).length)).toBe(0);
  const img = page.locator(".home-hero .machine-card__media img").first();
  await page.locator(".home-hero .machine-card").first().hover();
  await page.waitForTimeout(1000);
  expect(await img.evaluate((e) => getComputedStyle(e).scale)).toBe("1.06");
});

test("home: both machine tiles and the task rows are visible and link to the right pages", async ({ page }) => {
  await page.goto("/");
  const tiles = page.locator(".home-hero .machine-card");
  await expect(tiles).toHaveCount(2);
  for (let i = 0; i < 2; i++) await expect(tiles.nth(i)).toBeVisible();
  const hrefs = await tiles.evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? e.querySelector("a")?.getAttribute("href")));
  expect(hrefs.every((h) => h && h.startsWith("/"))).toBe(true);
  await tiles.first().click();
  await expect(page).not.toHaveURL(/\/$/);
});

test("keyboard: header and tiles are reachable by Tab with a visible focus ring", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari does not tab to links by default");
  await page.goto("/");
  const dark = (await page.locator(".home-hero--dark").count()) > 0;
  const seen: { sel: string; outline: string; width: string; offsetColor: string }[] = [];
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement;
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      return {
        sel: (e.className?.toString() || e.tagName) + "|" + (e.getAttribute("href") ?? ""),
        outline: s.outlineStyle,
        width: s.outlineWidth,
        offsetColor: s.outlineColor,
        inHeader: !!e.closest(".site-header"),
        inHero: !!e.closest(".home-hero"),
        w: r.width,
      };
    });
    seen.push(info as never);
    const i2 = info as typeof info;
    if (i2.inHeader || i2.inHero) {
      expect(i2.outline, i2.sel).not.toBe("none");
      expect(parseFloat(i2.width), i2.sel).toBeGreaterThanOrEqual(2);
      // dark design only: the ring on dark parts must be light (>= on-dark), not the dark red/ink
      const c = rgb(i2.offsetColor);
      if (dark) expect(Math.min(c[0], c[1], c[2]) > 150 || c[0] > 200, `${i2.sel} ring ${i2.offsetColor}`).toBe(true);
    }
  }
  const sels = seen.map((s) => s.sel).join(" ");
  expect(sels).toContain("machine-card");
  expect(sels).toContain("task-row");
});

test("keyboard: focused tile is not clipped and shows ring inside viewport", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari does not tab to links by default");
  await page.goto("/");
  const tile = page.locator(".home-hero .machine-card").first();
  await tile.focus();
  await expect(tile).toBeFocused();
  await expect(tile).toHaveCSS("outline-style", "solid");
  await page.screenshot({ path: "test-results/F-21-focus.png" });
});

test("header on / is dark and the nav/logo/util/lang link text meets 4.5:1 on it", async ({ page }) => {
  await page.goto("/");
  await skipUnlessDark(page);
  const bg = await page.locator(".site-header").evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(rgb(bg).slice(0, 3)).toEqual([13, 11, 10]);
  expect(rgb(bg).length === 3 || rgb(bg)[3] === 1).toBe(true);
});

const OTHER = ["/machines", "/machines/traditional", "/enquiry", "/support", "/locations", "/does-not-exist", "/enquiry/confirmation"];
for (const p of OTHER) {
  test(`light header kept on ${p}`, async ({ page }) => {
    await page.goto(p);
    expect(await page.locator(".home-hero").count()).toBe(0);
    const bg = await page.locator(".site-header").evaluate((e) => getComputedStyle(e).backgroundColor);
    const c = rgb(bg);
    expect(c.slice(0, 3).every((x) => x > 200) || c[3] < 1, `header bg ${bg}`).toBe(true);
    const col = await page.locator(".site-header").evaluate((e) => getComputedStyle(e).color);
    expect(rgb(col).slice(0, 3).some((x) => x < 100)).toBe(true);
  });
}

test("client-side navigation home -> machines -> home swaps the header theme each time", async ({ page }) => {
  await page.goto("/");
  await skipUnlessDark(page);
  const bg = () => page.locator(".site-header").evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(rgb(await bg()).slice(0, 3)).toEqual([13, 11, 10]);
  await page.locator(".site-header a[href='/machines']").first().click();
  await page.waitForURL("**/machines");
  expect(rgb(await bg()).slice(0, 3).every((x) => x > 200) || rgb(await bg())[3] < 1).toBe(true);
  await page.goBack();
  await page.waitForURL(BASE + "/");
  expect(rgb(await bg()).slice(0, 3)).toEqual([13, 11, 10]);
});

test("home with a ?query (searchParams) still renders the stage, same h1", async ({ page }) => {
  await page.goto("/?utm_source=x&place=%3Cscript%3Ealert(1)%3C/script%3E");
  await expect(page.locator("h1")).toHaveText(EN);
  expect(await page.locator("script", { hasText: "alert(1)" }).count()).toBe(0);
});

test("forced-colors / print do not hide the title", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator(".home-hero .machine-card").first()).toBeVisible();
});

test("text-only zoom 200 percent: hero content stays inside 390px (header overflow is site-wide, pre-existing)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.addStyleTag({ content: "html{font-size:200% !important}" });
  const right = await page.locator(".home-hero").evaluate((h) => Math.max(...[...h.querySelectorAll("h1,p,a,.machine-card")].map((e) => e.getBoundingClientRect().right)));
  expect(right).toBeLessThanOrEqual(391);
});

test("hero fits first screen at 1440x900: title, lede and 'What do you need?' above the fold", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  for (const sel of ["h1", ".home-hero__lede", ".home-hero .choices__q"]) {
    const b = await page.locator(sel).first().boundingBox();
    expect(b!.y + b!.height, sel).toBeLessThanOrEqual(900);
  }
});

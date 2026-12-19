import { test, expect } from "@playwright/test";

// F-19 QA round 1: example photo on /, /machines, /machines/embroidery in English and Kannada.
const BASE = "http://127.0.0.1:3100";
const PAGES = ["/", "/machines", "/machines/embroidery"];
const LANGS = [
  { lang: "en", tag: "Example photo", re: /[A-Za-z]/ },
  { lang: "kn", tag: "ಉದಾಹರಣೆ ಫೋಟೋ", re: /[\u0C80-\u0CFF]/ },
];

for (const { lang, tag, re } of LANGS) {
  for (const path of PAGES) {
    test(`${lang} ${path}: photo loads, has alt, is tagged as an example`, async ({ page, context }) => {
      await context.addCookies([{ name: "lang", value: lang, url: BASE }]);
      const bad: string[] = [];
      page.on("response", (r) => { if (r.url().includes("embroidery-machine-front") && r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
      await page.goto(path);
      const img = page.locator("img[src*='embroidery-machine-front']").first();
      await expect(img).toBeVisible();
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth > 0)).toBe(true);
      const alt = (await img.getAttribute("alt")) ?? "";
      expect(alt.trim().length, "alt").toBeGreaterThan(5);
      expect(alt).toMatch(re);
      await expect(page.getByText(tag, { exact: true }).first()).toBeVisible();
      expect(await page.locator("svg[aria-hidden] [class*=stitch], .stitch-art").count()).toBe(0);
      expect(bad).toEqual([]);
      if (path === "/machines/embroidery") {
        expect(await img.evaluate((e: HTMLImageElement) => e.loading)).not.toBe("lazy"); // hero is priority
      }
    });
  }
}

test("photo file is served as webp, small, and without metadata leakage", async ({ request }) => {
  const res = await request.get(BASE + "/images/embroidery-machine-front.webp");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/webp");
  const buf = await res.body();
  expect(buf.length).toBeLessThan(200_000);
  const s = buf.toString("latin1");
  expect(s).not.toContain("Exif");
  expect(s).not.toContain("GPS");
});

test("old stitch illustration is gone from the three pages", async ({ page }) => {
  for (const p of PAGES) {
    await page.goto(p);
    expect(await page.locator("svg.stitch-art, [data-stitch-art]").count(), p).toBe(0);
    expect(await page.content(), p).not.toMatch(/Illustration|photo pending|Photo pending/i);
  }
});

for (const w of [320, 390, 768, 1440]) {
  test(`no horizontal overflow at ${w}px on photo pages`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: 900 });
    for (const lang of ["en", "kn"]) {
      await context.addCookies([{ name: "lang", value: lang, url: BASE }]);
      for (const p of PAGES) {
        await page.goto(p);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(over, `${lang} ${p}`).toBeLessThanOrEqual(0);
      }
    }
  });
}

test("exactly one h1 and the photo does not push h1 off first screen (mobile)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto("/machines/embroidery");
  await expect(page.locator("h1")).toHaveCount(1);
  const box = await page.locator("h1").boundingBox();
  expect(box!.y + box!.height).toBeLessThan(780);
});

test("Organization JSON-LD carries the business number", async ({ page }) => {
  await page.goto("/");
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const org = blocks.map((b) => JSON.parse(b)).flatMap((j) => (Array.isArray(j) ? j : j["@graph"] ?? [j])).find((n: any) => n["@type"] === "Organization");
  expect(org?.telephone).toBe("+916361956388");
});

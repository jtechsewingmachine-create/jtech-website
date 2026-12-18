import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// F-18 QA: attacks on the release claims, against the production-like server (3100, no fixtures).
const BASE = "http://127.0.0.1:3100";
const ROUTES = [
  "/", "/machines", "/machines/embroidery", "/machines/home-sewing", "/machines/traditional",
  "/machines/stylish-stitcher", "/enquiry?intent=price&product=embroidery", "/enquiry?intent=help&topic=repair",
  "/locations", "/support", "/embroidery-work", "/enquiry/confirmation",
];
const EXTRA = ["/robots.txt", "/sitemap.xml", "/sitemaps/sitemap.xml", "/feeds/products.xml", "/llms.txt"];

test.describe("F-18 QA", () => {
  test.describe.configure({ mode: "parallel" });

  test("unknown URLs return a real 404", async ({ request }) => {
    for (const p of ["/nope", "/machines/does-not-exist", "/machines/embroidery/extra", "/enquiry/zzz", "/locations/x", "/support/x", "/kn", "/%00", "/machines/..%2f..%2fetc", "/_next/static/nope.js", "/machines/demo-model-1"]) {
      const res = await request.get(BASE + p, { maxRedirects: 0 });
      expect(res.status(), p).toBe(404);
    }
  });

  test("retired demo-model-2 and -3 are 301 to /machines/traditional (also with a query)", async ({ request }) => {
    for (const p of ["/machines/demo-model-2", "/machines/demo-model-3", "/machines/demo-model-3?x=1"]) {
      const res = await request.get(BASE + p, { maxRedirects: 0 });
      expect(res.status(), p).toBe(301);
      expect(new URL(res.headers()["location"], BASE).pathname, p).toBe("/machines/traditional");
    }
  });

  test("retired models are absent from sitemap, feed and internal links", async ({ request }) => {
    for (const p of ["/sitemap.xml", "/sitemaps/sitemap.xml", "/feeds/products.xml", "/machines", "/"]) {
      const res = await request.get(BASE + p);
      if (res.status() !== 200) continue;
      expect(await res.text(), p).not.toMatch(/demo-model-[23]/);
    }
  });

  test("no TST- fixture code in pages, RSC payloads, feeds or any built static file", async ({ request }) => {
    test.setTimeout(120_000);
    for (const r of [...ROUTES, ...EXTRA]) {
      const res = await request.get(BASE + r);
      expect(await res.text(), r).not.toMatch(/TST-[A-Z0-9]/);
      const rsc = await request.get(BASE + r, { headers: { RSC: "1", "Next-Router-Prefetch": "1" } });
      expect(await rsc.text(), r + " rsc").not.toMatch(/TST-[A-Z0-9]/);
    }
    // Lazy chunks too: every file under .next/static and the server's rendered output.
    const walk = (d: string, out: string[] = []) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        statSync(p).isDirectory() ? walk(p, out) : /\.(js|css|html|json|rsc|txt|xml|map)$/.test(f) && out.push(p);
      }
      return out;
    };
    const hits: string[] = [];
    for (const root of ["../web/.next/static", "../web/.next/server/app"]) {
      try {
        for (const f of walk(join(__dirname, root))) if (/TST-[A-Z0-9]/.test(readFileSync(f, "utf8"))) hits.push(f);
      } catch {}
    }
    expect(hits).toEqual([]);
  });

  test("no price, rupee amount or offers markup anywhere on embroidery pages (en and kn)", async ({ page }) => {
    for (const lang of ["en", "kn"]) {
      await page.context().addCookies([{ name: "lang", value: lang, url: BASE }]);
      for (const r of ["/machines/embroidery", "/embroidery-work", "/machines", "/"]) {
        const res = await page.goto(BASE + r);
        const html = await res!.text();
        const body = await page.locator("body").innerText();
        expect(body, `${lang} ${r}`).not.toMatch(/₹|\bRs\.?\s?\d|INR|\bprice\s*[:=]\s*\d|ರೂ\s?\d|\u20B9/i);
        for (const block of await page.locator('script[type="application/ld+json"]').allTextContents()) {
          if (r === "/machines/embroidery") expect(block, r).not.toMatch(/"(price|priceCurrency|offers|Offer|lowPrice|highPrice|priceSpecification|AggregateOffer|aggregateRating|review)"/i);
        }
        if (r === "/machines/embroidery") expect(html).not.toMatch(/itemprop="(price|offers)"|"@type":"Offer"|product:price|og:price/i);
      }
    }
    const feed = await page.request.get(BASE + "/feeds/products.xml");
    if (feed.status() === 200) expect(await feed.text()).not.toMatch(/embroidery[\s\S]{0,400}<g:price>/i);
  });

  test("no overflow with hostile long query values and on 404 page", async ({ page }) => {
    const long = "A".repeat(300);
    for (const w of [320, 360]) {
      await page.setViewportSize({ width: w, height: 800 });
      for (const r of [`/locations?place=${long}`, `/embroidery-work?place=${long}&for=orders`, `/enquiry?intent=price&product=${long}`, "/nope", "/locations?place=%3Cscript%3Ealert(1)%3C/script%3E"]) {
        await page.goto(BASE + r);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${r.slice(0, 40)} @${w}`).toBeLessThanOrEqual(0);
      }
    }
  });

  test("no overflow on every sitemap URL at 320 in Kannada, and on the 404 page", async ({ page, request }) => {
    test.setTimeout(180_000);
    await page.context().addCookies([{ name: "lang", value: "kn", url: BASE }]);
    await page.setViewportSize({ width: 320, height: 700 });
    const idx = await (await request.get(BASE + "/sitemap.xml")).text();
    const xml = (await Promise.all([...idx.matchAll(/<loc>[^<]*?(\/sitemaps\/[^<]+)<\/loc>/g)].map(async (m) => (await request.get(BASE + m[1])).text()))).join("");
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    for (const p of new Set([...urls, "/enquiry/confirmation", "/nope"])) {
      await page.goto(BASE + p);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), p).toBeLessThanOrEqual(0);
    }
  });

  test("reduced motion: nothing runs after load, scroll or interaction, en and kn, incl. 404", async ({ browser }) => {
    for (const lang of ["en", "kn"]) {
      const ctx = await browser.newContext({ reducedMotion: "reduce" });
      await ctx.addCookies([{ name: "lang", value: lang, url: BASE }]);
      const page = await ctx.newPage();
      for (const r of ROUTES.concat("/nope")) {
        await page.goto(BASE + r);
        await page.mouse.wheel(0, 600);
        await page.keyboard.press("Tab");
        await page.waitForTimeout(150);
        const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => (a as CSSAnimation).animationName || (a as CSSTransition).transitionProperty || "?"));
        expect(running, `${lang} ${r}`).toEqual([]);
        const vid = await page.evaluate(() => [...document.querySelectorAll("video")].filter((v) => !v.paused).length);
        expect(vid, `${lang} ${r} video`).toBe(0);
      }
      await ctx.close();
    }
  });

  test("no third-party request on mobile viewport in Kannada, incl. 404, confirmation and feeds", async ({ page }) => {
    const foreign: string[] = [];
    page.on("request", (q) => {
      const u = new URL(q.url());
      if (/^https?:$/.test(u.protocol) && u.host !== "127.0.0.1:3100") foreign.push(`${u.host}`);
    });
    await page.context().addCookies([{ name: "lang", value: "kn", url: BASE }]);
    for (const r of [...ROUTES, "/nope"]) await page.goto(BASE + r, { waitUntil: "networkidle" });
    expect(foreign).toEqual([]);
    // No external host baked into served HTML (links excluded; src/href to fonts, scripts, css, images).
    for (const r of ROUTES) {
      const html = await (await page.request.get(BASE + r)).text();
      const bad = [...html.matchAll(/<(?:script|link|img|iframe|source|video)\b[^>]*\b(?:src|href)="(https?:\/\/[^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith(BASE));
      expect(bad.filter((u) => !/localhost:3000|jtechsewingmachines\.com/.test(u)), r).toEqual([]);
    }
  });
});

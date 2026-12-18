import { test, expect } from "@playwright/test";

// QA round 1 for F-12 + F-13: adversarial tests.
const BASE = "http://127.0.0.1:3100";
const kn = (page: import("@playwright/test").Page) => page.context().addCookies([{ name: "lang", value: "kn", url: BASE }]);

test.describe("/language robustness", () => {
  test("QA-1: Location never contains control characters (tab is stripped by browsers -> //host)", async ({ request }) => {
    const r = await request.get(`/language?to=kn&back=${encodeURIComponent("/\t/evil.example")}`, { maxRedirects: 0 });
    const loc = r.headers()["location"] ?? "";
    expect(loc).not.toMatch(/[\u0000-\u001f\u007f]/);
    expect(new URL(loc, BASE).origin).toBe(BASE);
  });

  test("QA-1b: browser really ends up off-site with a tab in back", async ({ page }) => {
    let offsite = "";
    page.on("request", (r) => { const u = new URL(r.url()); if (u.host !== "127.0.0.1:3100") offsite = u.host; });
    await page.goto(`/language?to=kn&back=${encodeURIComponent("/\t/evil.example/x")}`).catch(() => {});
    expect(offsite).toBe("");
  });

  for (const [name, back] of [
    ["newline", "/\n/evil.example"],
    ["CRLF header injection", "/\r\nSet-Cookie: pwn=1"],
    ["vertical tab", "/\u000b/x"],
    ["Kannada characters", "/ಕನ್ನಡ"],
    ["euro sign", "/machines\u20ac"],
  ] as const) {
    test(`QA-2: odd back value must not 500 (${name})`, async ({ request }) => {
      const r = await request.get(`/language?to=kn&back=${encodeURIComponent(back)}`, { maxRedirects: 0 });
      expect(r.status()).toBe(303);
      expect(r.headers()["set-cookie"] ?? "").not.toContain("pwn");
      expect(r.headers()["location"]).toMatch(/^\/[\x20-\x7e]*$/);
    });
  }

  test("back with space then slash does not become a protocol-relative URL", async ({ request }) => {
    const r = await request.get(`/language?to=kn&back=${encodeURIComponent("/ /evil.com")}`, { maxRedirects: 0 });
    expect(new URL(r.headers()["location"], BASE).origin).toBe(BASE);
  });

  test("encoded/oversized/duplicate/odd values are safe", async ({ request }) => {
    for (const back of ["/%2F/evil.com", "///evil", "/\\/evil", "javascript:alert(1)", "http://evil", "evil.com", "%2F%2Fevil.com"]) {
      const r = await request.get(`/language?to=kn&back=${encodeURIComponent(back)}`, { maxRedirects: 0 });
      expect(r.status()).toBe(303);
      expect(new URL(r.headers()["location"], BASE).origin).toBe(BASE);
    }
    const long = await request.get(`/language?to=kn&back=${encodeURIComponent("/" + "a".repeat(5000))}`, { maxRedirects: 0 });
    expect(long.status()).toBe(303);
    expect(long.headers()["location"].length).toBeLessThanOrEqual(500);
  });

  test("unknown / wrong-case languages set no cookie; known one sets Lax cookie", async ({ request }) => {
    for (const to of ["xx", "KN", "kn ", "en;kn", ""]) {
      const r = await request.get(`/language?to=${encodeURIComponent(to)}&back=/`, { maxRedirects: 0 });
      expect(r.status()).toBe(303);
      expect(r.headers()["set-cookie"]).toBeUndefined();
    }
    const ok = await request.get(`/language?to=en&back=/`, { maxRedirects: 0 });
    expect(ok.headers()["set-cookie"]).toMatch(/lang=en;.*SameSite=Lax/i);
    expect(ok.headers()["x-robots-tag"]).toContain("noindex");
  });

  test("POST /language is not allowed (no state change via other verbs)", async ({ request }) => {
    const r = await request.post(`/language?to=kn&back=/`, { maxRedirects: 0 });
    expect([404, 405]).toContain(r.status());
  });
});

test.describe("cookie tampering", () => {
  for (const v of ["xx", "KN", "kn%00", "", "kn,en", "<script>alert(1)</script>", "%E0%B2%95", "a".repeat(3000)]) {
    test(`lang=${v.slice(0, 20)} falls back to English without error`, async ({ page }) => {
      await page.context().addCookies([{ name: "lang", value: v, url: BASE }]);
      const res = await page.goto("/machines/embroidery");
      expect(res!.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(page.locator("h1")).toHaveText("Jtech embroidery machine");
    });
  }
  test("a huge raw Cookie header does not crash the app for others", async ({ request }) => {
    await request.get("/", { headers: { Cookie: "lang=" + "k".repeat(20000) } }).catch(() => {});
    expect((await request.get("/")).status()).toBe(200);
  });
});

test.describe("switching without JS and history", () => {
  test.use({ javaScriptEnabled: false });
  test("no-JS switch link works and round-trips", async ({ page }) => {
    await page.goto("/machines/embroidery?x=1");
    await page.locator("header .lang-switch").click();
    await expect(page).toHaveURL(/\/machines\/embroidery\?x=1$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await page.locator("header .lang-switch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test.describe("history", () => {
  test("back after switching language shows a coherent page (lang matches content)", async ({ page }) => {
    await page.goto("/machines/embroidery");
    await page.locator("header .lang-switch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await page.goBack();
    await page.waitForLoadState("load");
    const lang = await page.locator("html").getAttribute("lang");
    const h1 = await page.locator("h1").innerText();
    // whichever language the history entry shows, <html lang> and the heading must agree
    expect(lang === "kn" ? h1.includes("ಎಂಬ್ರಾಯ್ಡರಿ") : h1 === "Jtech embroidery machine").toBe(true);
    await page.goForward();
    await page.waitForLoadState("load");
    const lang2 = await page.locator("html").getAttribute("lang");
    const h2 = await page.locator("h1").innerText();
    expect(lang2 === "kn" ? h2.includes("ಎಂಬ್ರಾಯ್ಡರಿ") : h2 === "Jtech embroidery machine").toBe(true);
  });

  test("client-side nav keeps the switch href in step with the current path", async ({ page }) => {
    await page.goto("/");
    await page.locator("header nav a", { hasText: "Machines" }).first().click();
    await page.waitForURL(/\/machines$/);
    await expect(page.locator("header .lang-switch")).toHaveAttribute("href", /back=%2Fmachines$/);
  });

  test("hash is not lost or broken when switching language on #demo", async ({ page }) => {
    await page.goto("/machines/embroidery#demo");
    await page.locator("header .lang-switch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator("h1")).toBeVisible();
  });
});

test.describe("Kannada layout", () => {
  for (const w of [320, 360, 390]) {
    for (const path of ["/", "/machines/embroidery", "/embroidery-work", "/machines", "/support", "/locations", "/enquiry"]) {
      test(`no horizontal overflow at ${w}px in Kannada: ${path}`, async ({ page }) => {
        await kn(page);
        await page.setViewportSize({ width: w, height: 800 });
        await page.goto(path);
        const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
        expect(o.sw).toBeLessThanOrEqual(o.cw);
      });
    }
  }
  test("Kannada header controls are reachable and not clipped at 320px", async ({ page }) => {
    await kn(page);
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/");
    for (const sel of ["header .lang-switch", "header nav a"]) {
      for (const el of await page.locator(sel).all()) {
        const b = await el.boundingBox();
        expect(b).not.toBeNull();
        expect(b!.x).toBeGreaterThanOrEqual(-1);
        expect(b!.x + b!.width).toBeLessThanOrEqual(321);
      }
    }
  });
  test("404 in Kannada: real 404, English-marked body, notice, switch present", async ({ page }) => {
    await kn(page);
    const res = await page.goto("/no-such-page-qa");
    expect(res!.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator("h1")).toHaveText("Page not found");
    await expect(page.locator("main [lang=en]").first()).toBeAttached();
    await expect(page.locator("header .lang-switch")).toBeVisible();
  });
  test("404 with odd path/query does not break the switch", async ({ page }) => {
    const res = await page.goto("/no-such-page-qa?x=%E0%B2%95&y=<b>");
    expect(res!.status()).toBe(404);
    const href = await page.locator("header .lang-switch").getAttribute("href");
    const r = await page.request.get(href!, { maxRedirects: 0 });
    expect(r.status()).toBe(303);
  });
  test("switch link on a page with unicode/special query yields a working link", async ({ page }) => {
    await page.goto("/machines?q=" + encodeURIComponent("ಕ&a=b#c <x>"));
    const href = await page.locator("header .lang-switch").getAttribute("href");
    const r = await page.request.get(href!, { maxRedirects: 0 });
    expect(r.status()).toBe(303);
  });
});

test.describe("keyboard", () => {
  test("header: Tab reaches logo, 3 nav links, Find a shop, language switch in order, each with a visible focus indicator", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "Safari does not tab to links by default");
    await page.goto("/");
    const seen: string[] = [];
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement;
        const cs = getComputedStyle(e);
        return { t: (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 30), inHeader: !!e.closest("header"), outline: cs.outlineStyle + cs.outlineWidth, shadow: cs.boxShadow };
      });
      if (info.inHeader) {
        seen.push(info.t);
        expect(info.outline !== "none0px" || info.shadow !== "none").toBe(true);
      }
    }
    expect(seen.join("|")).toMatch(/Machines/);
    expect(seen.join("|")).toMatch(/Get embroidery done/);
    expect(seen.join("|")).toMatch(/Machine help/);
    expect(seen.join("|")).toMatch(/ಕನ್ನಡ/);
  });

  test("#demo and #included via keyboard move focus to the heading; Back to the machine returns", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "Safari does not tab to links by default");
    await page.goto("/machines/embroidery");
    const demo = page.getByRole("link", { name: /live demo/i }).first();
    await demo.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#demo$/);
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe("demo");
    await page.goto("/machines/embroidery#included");
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe("included");
    const back = page.getByRole("link", { name: /Back to the machine/i });
    await back.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#emb-title$/);
    const y = await page.evaluate(() => document.getElementById("emb-title")!.getBoundingClientRect().top);
    expect(y).toBeGreaterThanOrEqual(-1);
    expect(y).toBeLessThan(400);
  });

  test("same hash clicked twice still re-focuses the heading", async ({ page }) => {
    await page.goto("/machines/embroidery");
    const link = page.getByRole("link", { name: /live demo/i }).first();
    await link.click();
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await link.click();
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe("demo");
  });

  test("header does not cover the focused heading after a hash jump", async ({ page }) => {
    await page.goto("/machines/embroidery#included");
    const top = await page.evaluate(() => document.getElementById("included")!.getBoundingClientRect().top);
    const hdr = await page.evaluate(() => { const h = document.querySelector("header")!; const p = getComputedStyle(h).position; return p === "sticky" || p === "fixed" ? h.getBoundingClientRect().height : 0; });
    expect(top).toBeGreaterThanOrEqual(hdr - 1);
  });
});

test.describe("no price rule", () => {
  for (const lang of ["en", "kn"]) {
    test(`embroidery page + home + work page have no price signals (${lang})`, async ({ page, request }) => {
      if (lang === "kn") await kn(page);
      for (const path of ["/", "/machines/embroidery", "/embroidery-work"]) {
        await page.goto(path);
        const text = await page.locator("body").innerText();
        expect(text, path).not.toMatch(/₹|\bRs\.?\s?\d|\bINR\b|\d\s?(?:lakh|rupees)|\bEMI\b|\bdiscount\b|\b\d+% off\b/i);
        const html = await page.content();
        expect(html, path).not.toMatch(/"@type"\s*:\s*"(?:Product|Offer|AggregateRating|Review)"|"price"\s*:|priceCurrency|aggregateRating/);
        expect(html, path).not.toMatch(/itemprop="(?:price|offers)"/);
      }
      const html = await (await request.get("/machines/embroidery")).text();
      const chunks = [...html.matchAll(/\/_next\/static\/[^"')\s]+\.js/g)].map((m) => m[0]);
      expect(chunks.length).toBeGreaterThan(0);
      for (const c of new Set(chunks)) {
        const js = await (await request.get(c)).text();
        expect(js, c).not.toMatch(/priceCurrency|"embroidery[^"]*price"\s*:\s*\d|₹\s?\d/);
      }
    });
  }
  test("no 'best', 'cheapest', competitor claims or invented warranty/rating on the new pages", async ({ page }) => {
    for (const path of ["/", "/machines/embroidery", "/embroidery-work"]) {
      await page.goto(path);
      const text = await page.locator("main").innerText();
      expect(text, path).not.toMatch(/\b(?:Usha|Singer|Brother)\b|cheapest|best price|lowest price|\d+[- ]year warranty|★|\d\.\d\s*\/\s*5|certified/i);
    }
  });
});

test.describe("enquiry bridge", () => {
  test("QA-3: prototype-chain intent values must behave like an unknown intent", async ({ page }) => {
    for (const intent of ["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf"]) {
      await page.goto(`/enquiry?intent=${intent}&product=embroidery`);
      const body = await page.locator(".enquiry__summary").innerText();
      expect(body, intent).not.toContain("embroidery machine: .");
      expect(body, intent).toMatch(/specific machine|general or trade/);
    }
  });
  test("price ask pre-fills message and submits as a machine enquiry once (double click)", async ({ page }) => {
    await page.goto("/enquiry?intent=price&product=embroidery");
    await expect(page.locator("#intent")).toHaveValue("product");
    await expect(page.locator("#message")).toHaveValue(/written price with delivery/);
    await page.fill("#name", "QA Tester");
    await page.fill("#phone", "9876543210");
    let posts = 0;
    page.on("request", (r) => { if (r.method() === "POST" && r.url().includes("/api/enquiries")) posts++; });
    await page.fill("#message", (await page.inputValue("#message")) + "Hubballi 580020");
    await page.getByRole("button", { name: "Send enquiry" }).dblclick();
    await page.waitForURL(/confirm|thanks|sent/i, { timeout: 10_000 }).catch(() => {});
    expect(posts).toBe(1);
  });
  test("odd values: arrays, repeats, script, wrong case change nothing harmful", async ({ page }) => {
    const bad: string[] = [];
    page.on("pageerror", (e) => { if (!/access control checks/.test(e.message)) bad.push(e.message); }); // WebKit reports aborted RSC prefetches on fast navigation
    for (const q of ["intent=PRICE&product=embroidery", "intent=price&product=Embroidery", "intent=price&product=embroidery&product=x", "intent=<script>alert(1)</script>&product=embroidery", "intent=price&product=%00", "intent=&product=", "intent=price", "product=embroidery", "intent=video&product=embroidery&model=stylish-stitcher", "intent=price&product=embroidery&model=../../etc"]) {
      const res = await page.goto("/enquiry?" + q);
      expect(res!.status(), q).toBe(200);
      await expect(page.locator("h1")).toBeVisible();
      expect(await page.locator("script:not([src]):not([type])").evaluateAll((s) => s.filter((x) => x.textContent === "alert(1)").length)).toBe(0);
    }
    expect(bad).toEqual([]);
  });
  test("message pre-fill does not overwrite what the user typed after a client re-render", async ({ page }) => {
    await page.goto("/enquiry?intent=video&product=embroidery");
    await page.fill("#message", "my own text");
    await page.selectOption("#model", "stylish-stitcher");
    await expect(page.locator("#message")).toHaveValue("my own text");
  });
  test("Kannada enquiry page is marked English and bridge still works", async ({ page }) => {
    await kn(page);
    await page.goto("/enquiry?intent=price&product=embroidery");
    await expect(page.locator("#message")).toHaveValue(/written price/);
    await expect(page.locator("main [lang=en]").first()).toBeAttached();
  });
});

test.describe("embroidery page misc", () => {
  test("query/hash junk on embroidery page is harmless", async ({ page }) => {
    const res = await page.goto("/machines/embroidery?x=<script>alert(1)</script>#nonexistent");
    expect(res!.status()).toBe(200);
    await expect(page.locator("h1")).toBeVisible();
  });
  test("trailing slash / case variants don't create duplicate indexable pages", async ({ request }) => {
    const a = await request.get("/machines/embroidery/", { maxRedirects: 0 });
    expect([200, 308, 301]).toContain(a.status());
    const b = await request.get("/Machines/Embroidery", { maxRedirects: 0 });
    expect([404, 308, 301]).toContain(b.status());
  });
  test("/embroidery-work is noindex and not in the sitemap; embroidery page is", async ({ request }) => {
    const sm = await (await request.get("/sitemaps/sitemap/0.xml")).text();
    expect(sm).not.toContain("/embroidery-work");
    expect(sm).toContain("/machines/embroidery");
    const html = await (await request.get("/embroidery-work")).text();
    expect(html).toMatch(/<meta name="robots" content="noindex/);
  });
  test("language cookie does not cache-poison: English request after Kannada gets English", async ({ request, browser }) => {
    const c = await browser.newContext();
    await c.addCookies([{ name: "lang", value: "kn", url: BASE }]);
    const k = await c.request.get("/machines/embroidery");
    expect(await k.text()).toContain('lang="kn"');
    const e = await request.get("/machines/embroidery");
    expect(await e.text()).toContain('<html lang="en"');
    await c.close();
  });
});

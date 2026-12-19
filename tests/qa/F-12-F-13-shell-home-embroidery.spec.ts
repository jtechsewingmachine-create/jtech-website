import { test, expect } from "@playwright/test";

// F-12 (shell v2, English/Kannada, home) and F-13 (embroidery machine page).
const BASE = "http://127.0.0.1:3100";
const kn = async (page: import("@playwright/test").Page) =>
  page.context().addCookies([{ name: "lang", value: "kn", url: BASE }]);

test.describe("home", () => {
  test("answer first: h1, lede and the four choices are on the first screen", async ({ page }) => {
    await page.goto("/");
    const h1 = page.locator("h1");
    await expect(h1).toHaveCount(1);
    await expect(h1).toHaveText("Jtech sewing machines"); // carries the registered targetQuery
    const vh = page.viewportSize()!.height;
    expect((await page.locator(".home-hero__lede").boundingBox())!.y).toBeLessThan(vh);
    expect((await page.locator(".machine-card--emb").boundingBox())!.y).toBeLessThan(vh);
    const links = await page.locator(".machine-choices a, .task-rows a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    expect(links).toEqual(["/machines/embroidery", "/machines/home-sewing", "/embroidery-work", "/support"]); // F-17: sewing card → home sewing choice
  });

  test("the embroidery photo is tagged as an example photo, the white machine as a studio image", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".machine-card--emb .media-tag")).toHaveText("Example photo");
    await expect(page.locator(".machine-card--sew .media-tag")).toHaveText("Studio image");
  });

  test("Ask for a call goes to a general enquiry", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("section.unsure").getByRole("link", { name: "Ask for a call" })).toHaveAttribute(
      "href",
      "/enquiry?intent=general",
    );
  });
});

test.describe("language", () => {
  test("switching to Kannada sets the cookie, keeps the page and query, and flips <html lang>", async ({ page }) => {
    await page.goto("/machines/embroidery?x=1");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.locator("header .lang-switch").click();
    await expect(page).toHaveURL(/\/machines\/embroidery\?x=1$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator("h1")).toHaveText("Jtech ಎಂಬ್ರಾಯ್ಡರಿ ಮಷಿನ್");
    const cookie = (await page.context().cookies()).find((c) => c.name === "lang");
    expect(cookie?.value).toBe("kn");
    expect(cookie?.sameSite).toBe("Lax");
    await page.locator("header .lang-switch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toHaveText("Jtech embroidery machine");
  });

  test("/language only returns to a same-site path", async ({ request }) => {
    for (const [back, want] of [
      ["/support", "/support"],
      ["//evil.example/x", "/"],
      ["/\\evil.example", "/"],
      ["https://evil.example", "/"],
      ["", "/"],
      ["/\t/evil.example", "/"], // CR-1: browsers strip tabs, so this would become //evil.example
      ["/\n/evil.example", "/"],
      ["/\\/evil.example", "/"],
      ["/%2F/evil.example", "/%2F/evil.example"], // stays a path on this site
      ["/machines?x=1#included", "/machines"],
      ["/" + "a".repeat(600), "/"],
    ]) {
      const r = await request.get(`/language?to=kn&back=${encodeURIComponent(back)}`, { maxRedirects: 0 });
      expect(r.status(), back).toBe(303);
      expect(new URL(r.headers()["location"], BASE).pathname, back).toBe(want);
      expect(new URL(r.headers()["location"], BASE).host, back).toBe("127.0.0.1:3100");
      expect(r.headers()["x-robots-tag"]).toContain("noindex");
    }
  });

  test("without back=, it returns to a same-site referer only", async ({ request }) => {
    const own = await request.get("/language?to=kn", { maxRedirects: 0, headers: { referer: `${BASE}/support?a=1` } });
    expect(own.headers()["location"]).toBe("/support?a=1");
    const other = await request.get("/language?to=kn", { maxRedirects: 0, headers: { referer: "https://evil.example/x" } });
    expect(other.headers()["location"]).toBe("/");
  });

  test("the cookie is Secure only over https", async ({ request }) => {
    const plain = await request.get("/language?to=kn&back=/", { maxRedirects: 0 });
    expect(plain.headers()["set-cookie"]).not.toContain("Secure");
    const tls = await request.get("/language?to=kn&back=/", { maxRedirects: 0, headers: { "x-forwarded-proto": "https" } });
    expect(tls.headers()["set-cookie"]).toContain("Secure");
  });

  test("an unknown language is ignored and sets no cookie", async ({ request }) => {
    const r = await request.get("/language?to=fr&back=/", { maxRedirects: 0 });
    expect(r.status()).toBe(303);
    expect(r.headers()["set-cookie"] ?? "").not.toContain("lang=fr");
  });

  test("Kannada home: h1 still contains Jtech, nav in Kannada, no horizontal scroll", async ({ page }) => {
    await kn(page);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator("h1")).toContainText("Jtech");
    await expect(page.getByRole("navigation").first().getByRole("link").first()).toHaveText("ಮಷಿನ್‌ಗಳು");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test("pages without Kannada copy say so and mark their content English", async ({ page }) => {
    await kn(page);
    for (const path of ["/enquiry", "/machines/stylish-stitcher", "/nope"]) { // /locations (F-15), /support and /machines (F-17) are translated
      await page.goto(path);
      await expect(page.locator(".untranslated"), path).toBeVisible();
      await expect(page.locator('main [lang="en"] h1'), path).toHaveCount(1);
    }
  });

  test("the machine list is in Kannada; only the English demo card is marked English", async ({ page }) => {
    await kn(page);
    await page.goto("/machines");
    await expect(page.locator(".untranslated")).toHaveCount(0);
    await expect(page.locator("h1")).toContainText("ಹೊಲಿಗೆ ಮಷಿನ್");
    await expect(page.getByRole("link", { name: "ಮನೆ ಬಳಕೆಯ ಹೊಲಿಗೆ ಮಷಿನ್‌ಗಳನ್ನು ಹೋಲಿಸಿ" })).toBeVisible();
    await expect(page.locator(".range-note")).toBeVisible();
    await expect(page.locator('main [lang="en"] .product-card')).toHaveCount(1);
  });

  test("English pages have no untranslated notice", async ({ page }) => {
    await page.goto("/machines");
    await expect(page.locator(".untranslated")).toHaveCount(0);
  });
});

test.describe("navigation", () => {
  test("the current section is marked aria-current", async ({ page }) => {
    await page.goto("/machines/embroidery");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link", { name: "Machines" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "Machine help" })).not.toHaveAttribute("aria-current", /.*/);
  });

  test("the machine list links to the embroidery machine", async ({ page }) => {
    await page.goto("/machines");
    await page.locator('a[href="/machines/embroidery"]').first().click();
    await expect(page.locator("h1")).toHaveText("Jtech embroidery machine");
  });
});

test.describe("embroidery machine page (F-13)", () => {
  test("h1, identification and the two asks", async ({ page }) => {
    await page.goto("/machines/embroidery");
    await expect(page.locator("h1")).toHaveText("Jtech embroidery machine");
    await expect(page.locator(".id-chip")).toHaveText("12-needle embroidery machine");
    await expect(page.getByRole("link", { name: "Ask for price with delivery" })).toHaveAttribute(
      "href",
      "/enquiry?intent=price&product=embroidery",
    );
    await expect(page.getByRole("link", { name: "Ask for a video demo" })).toHaveAttribute(
      "href",
      "/enquiry?intent=video&product=embroidery",
    );
  });

  test("no price anywhere: not in the HTML, the schema or the scripts", async ({ page, request }) => {
    const html = await (await request.get("/machines/embroidery")).text();
    expect(html).not.toMatch(/₹|\bINR\b|\bRs\.?\s?\d|"price"|"offers"|"@type":"Product"/);
    await page.goto("/machines/embroidery");
    const scripts = await page.evaluate(() => performance.getEntriesByType("resource").map((e) => e.name).filter((n) => n.endsWith(".js")));
    for (const src of scripts) {
      const js = await (await request.get(new URL(src).pathname)).text();
      expect(js, src).not.toMatch(/₹\s?\d/);
    }
  });

  test("the hero photo is described, loaded and labelled as an example (D-056)", async ({ page }) => {
    await page.goto("/machines/embroidery");
    const img = page.locator(".art-frame--photo img");
    await expect(img).toHaveAttribute("alt", /Jtech embroidery machine/);
    expect(await img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    await expect(page.locator(".art-frame--photo .media-tag")).toHaveText("Example photo");
    await expect(page.locator(".product-hero__media figcaption")).toContainText("An example photo");
  });

  test("the shop visit is shown as unavailable, never as a link", async ({ page }) => {
    await page.goto("/machines/embroidery");
    const off = page.locator(".option-card--off");
    await expect(off).toBeVisible();
    await expect(off.locator("a")).toHaveCount(0);
  });

  test("#included and #demo land on their headings, and Back returns to the machine", async ({ page }) => {
    await page.goto("/machines/embroidery#included");
    await expect(page.locator("#included")).toBeInViewport();
    await page.getByRole("link", { name: "Back to the machine" }).click();
    await expect(page.locator("#emb-title")).toBeInViewport();
    await page.goto("/machines/embroidery#demo");
    await expect(page.locator("#demo")).toBeInViewport();
  });

  test("breadcrumb schema matches the visible breadcrumb", async ({ page }) => {
    await page.goto("/machines/embroidery");
    const lds = await page.locator('script[type="application/ld+json"]').allTextContents();
    const crumbs = lds.map((t) => JSON.parse(t)).find((j) => j["@type"] === "BreadcrumbList");
    expect(crumbs.itemListElement.map((i: { name: string }) => i.name)).toEqual(["Jtech Sewing Machines", "Machines", "Embroidery machine"]); // home + the visible trail
    await expect(page.locator("nav.breadcrumb")).toContainText("Embroidery machine");
  });

  test("no horizontal scroll at 320px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    for (const path of ["/", "/machines/embroidery", "/embroidery-work"]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    }
  });
});

test.describe("embroidery work (minimal)", () => {
  test("says plainly that nobody is listed yet, and is not indexed", async ({ page }) => {
    await page.goto("/embroidery-work");
    await expect(page.getByRole("status")).toContainText("No embroiderers are listed yet");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
});

test.describe("embroidery asks (F-14 replaced the D-049 bridge)", () => {
  test("price and video open the request form; other links keep the legacy form", async ({ page }) => {
    for (const intent of ["price", "video"]) {
      await page.goto(`/enquiry?intent=${intent}&product=embroidery`);
      await expect(page.locator("#req-place")).toBeVisible();
      await expect(page.locator("#name")).toHaveCount(0);
    }
    await page.goto("/enquiry?intent=price&product=nope");
    await expect(page.locator("#name")).toBeVisible();
    await expect(page.locator("#req-place")).toHaveCount(0);
  });
});

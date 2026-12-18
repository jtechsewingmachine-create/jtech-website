import { test, expect, type Page, type Request } from "@playwright/test";
import { randomUUID } from "node:crypto";

// F-17 QA round 1: adversarial probes for household and owner-help routes. Synthetic data only.
const FX = "http://127.0.0.1:3101";
const XSS = `"><img src=x onerror="window.__xss=1"><script>window.__xss=1</script>`;

const help = (over: Record<string, unknown> = {}) => ({
  intent: "help", topic: "repair", locale: "en-IN", place: { town: "Pune" }, phone: "9000000001",
  reply: "call", recipient: { type: "jtech" }, noticeVersion: "response-en-v1", ...over,
});
const post = (request: any, data: unknown) =>
  request.post("/api/enquiries", { data, headers: { "Idempotency-Key": `q_${randomUUID()}` } });

const posts = (page: Page) => {
  const seen: Request[] = [];
  page.on("request", (r) => { if (r.method() === "POST" && r.url().endsWith("/api/enquiries")) seen.push(r); });
  return seen;
};
async function fill(page: Page, note = "") {
  await expect(page.getByRole("button", { name: "Check my request" })).toBeEnabled();
  await page.fill("#req-place", "Dharwad");
  await page.fill("#req-phone", "9876543210");
  await page.locator("#req-reply-call").check();
  if (note) await page.fill("#req-note", note);
}

test.describe("U06 redirects", () => {
  test("retired slugs: query kept or dropped sanely, trailing slash and case do not loop or 5xx", async ({ request }) => {
    for (const p of ["/machines/demo-model-3?utm=x", "/machines/demo-model-2/", "/machines/DEMO-MODEL-2", "/machines/demo-model-2/extra"]) {
      const r = await request.get(p, { maxRedirects: 0 });
      expect(r.status(), p).toBeLessThan(500);
      // a trailing slash is first normalised by Next (308), then the 301 applies: acceptable
      if (r.status() >= 300 && r.status() < 400 && !p.endsWith("/")) expect(r.status(), p).toBe(301);
    }
    const final = await request.get("/machines/demo-model-3?utm=x");
    expect(final.status()).toBe(200);
    expect(await final.text()).toContain("Jtech traditional sewing machine");
  });
  test("sitemap, llms and JSON-LD no longer list the retired listings", async ({ request }) => {
    for (const p of ["/sitemap.xml", "/llms.txt", "/machines", "/machines/traditional"]) {
      const r = await request.get(p);
      if (r.status() !== 200) continue;
      expect(await r.text(), p).not.toMatch(/demo-model-[23]/);
    }
  });
  test("new pages are indexable with canonical, one h1, no price in JSON-LD", async ({ request }) => {
    for (const p of ["/machines/home-sewing", "/machines/traditional", "/support"]) {
      const html = await (await request.get(p)).text();
      expect(html, p).toContain(`rel="canonical"`);
      expect(html, p).not.toMatch(/noindex/);
      expect(html.match(/<h1/g)?.length, p).toBe(1);
      expect(html, p).not.toMatch(/"price"|"offers"|aggregateRating|₹/);
    }
  });
});

test.describe("query hardening", () => {
  for (const path of [
    `/support?model=${encodeURIComponent(XSS)}`,
    `/support?model=__proto__`,
    `/support?model=constructor&model=embroidery`,
    `/locations?place=Hubballi&need=home&product=${encodeURIComponent(XSS)}&variant=${encodeURIComponent(XSS)}`,
    `/locations?product=traditional&variant=set%00`,
    `/embroidery-work?place=${encodeURIComponent(XSS)}&for=${encodeURIComponent(XSS)}`,
    `/enquiry?intent=help&topic=repair&place=${encodeURIComponent(XSS)}&product=${encodeURIComponent(XSS)}`,
    `/enquiry?intent=help&topic=__proto__`,
    `/enquiry?intent=help&topic=repair&topic=lessons&product=traditional&product=embroidery`,
    `/enquiry?intent=help&topic=trade`,
  ]) {
    test(`no XSS, no 5xx: ${path.slice(0, 70)}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(path);
      expect(res!.status()).toBeLessThan(500);
      expect(await page.evaluate(() => (window as any).__xss)).toBeUndefined();
      expect(await page.locator("img[src='x']").count()).toBe(0);
      expect(errors).toEqual([]);
    });
  }

  test("variant without traditional product is dropped on /locations and the request", async ({ page }) => {
    await page.goto(`${FX}/locations?need=home&product=stylish-stitcher&variant=set&place=Hubballi`);
    await expect(page.locator(".shops__for")).not.toContainText(/full set|head/i);
    for (const h of await page.locator("a[href*='intent=help']").evaluateAll((as) => as.map((a) => a.getAttribute("href")))) {
      expect(h).not.toContain("variant=");
    }
    await page.goto(`${FX}/locations?need=home&product=traditional&variant=bogus&place=Hubballi`);
    for (const h of await page.locator("a[href*='intent=help']").evaluateAll((as) => as.map((a) => a.getAttribute("href")))) {
      expect(h).not.toContain("bogus");
    }
  });

  test("embroidery-work: PIN, huge and odd values", async ({ page }) => {
    await page.goto("/embroidery-work?for=bogus&place=580001");
    await expect(page.locator(".shop-results")).toContainText("580001");
    await page.goto(`/embroidery-work?place=${"a".repeat(5000)}`);
    await expect(page.locator("main")).toBeVisible();
    await page.goto("/embroidery-work?place=%20%20%20");
    await expect(page.locator("h1")).toHaveCount(1);
  });
});

test.describe("API: help rules (through the proxy)", () => {
  test("accepts a clean help request and a 300-emoji note (300 runes)", async ({ request }) => {
    expect((await post(request, help())).status()).toBe(201);
    expect((await post(request, help({ note: "😀".repeat(300) }))).status()).toBe(201);
    const r = await post(request, help({ note: "😀".repeat(301) }));
    expect([r.status(), (await r.json()).errors?.note]).toEqual([422, "too_long"]);
  });
  test("note: control chars, whitespace-only, padding, tabs/newlines", async ({ request }) => {
    const bad = await post(request, help({ note: "a\u0000b" }));
    expect([bad.status(), (await bad.json()).errors?.note]).toEqual([422, "format"]);
    expect((await post(request, help({ note: "a\u001bb" }))).status()).toBe(422);
    expect((await post(request, help({ note: "   \n  " }))).status()).toBe(201);
    expect((await post(request, help({ note: "  " + "x".repeat(300) + "  " }))).status()).toBe(201);
    expect((await post(request, help({ note: "a\tb\r\nc" }))).status()).toBe(201);
  });
  test("note on a non-help intent is refused", async ({ request }) => {
    const r = await post(request, { ...help({ intent: "price", productId: "embroidery", note: "hi" }), topic: undefined });
    expect(r.status()).toBe(422);
  });
  test("topic: required for help, invalid value, forbidden on price", async ({ request }) => {
    expect((await post(request, help({ topic: "" }))).status()).toBe(422);
    expect((await post(request, help({ topic: "REPAIR" }))).status()).toBe(422);
    expect((await post(request, help({ topic: "x' OR 1=1 --" }))).status()).toBe(422);
    expect((await post(request, help({ intent: "price", productId: "embroidery" }))).status()).toBe(422);
  });
  test("product/variant: unknown product, variant on non-traditional, variant on traditional", async ({ request }) => {
    expect((await post(request, help({ productId: "demo-model-2" }))).status()).toBe(422);
    expect((await post(request, help({ productId: "embroidery", variant: "set" }))).status()).toBe(422);
    expect((await post(request, help({ productId: "traditional", variant: "set" }))).status()).toBe(201);
    expect((await post(request, help({ productId: "traditional", variant: "full" }))).status()).toBe(422);
  });
  test("help to a shop with share is not silently a sales lead", async ({ request }) => {
    const r = await post(request, help({ recipient: { type: "shop", shopId: "TST-REP" }, shopShare: true }));
    expect([200, 201, 409, 422]).toContain(r.status());
    expect(r.status(), "help must go to Jtech only (handoff: no shop choice)").toBe(422);
  });
});

test.describe("form behaviour", () => {
  test("double-click Send creates one request", async ({ page }) => {
    await page.goto("/enquiry?intent=help&topic=lessons");
    await fill(page, "hello");
    const sent = posts(page);
    await page.getByRole("button", { name: "Check my request" }).click();
    await page.getByRole("button", { name: "Send request" }).dblclick();
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(sent.length).toBe(1);
  });

  test("300 emoji note passes the form check (rune count, not UTF-16)", async ({ page }) => {
    await page.goto("/enquiry?intent=help&topic=other");
    await fill(page, "😀".repeat(300));
    await expect(page.locator(".field__count")).toHaveText("300/300");
    await page.getByRole("button", { name: "Check my request" }).click();
    await expect(page.locator(".error-summary")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Send request" })).toBeVisible();
  });

  test("control character in note is refused at the form, nothing sent", async ({ page }) => {
    await page.goto("/enquiry?intent=help&topic=other");
    await fill(page);
    await page.locator("#req-note").evaluate((el: HTMLTextAreaElement) => {
      const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
      set.call(el, "bad\u0007char");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const sent = posts(page);
    await page.getByRole("button", { name: "Check my request" }).click();
    await expect(page.locator(".error-summary")).toBeVisible();
    expect(sent).toHaveLength(0);
  });

  test("HTML in the note is shown as text in the review and receipt, never executed", async ({ page }) => {
    await page.goto("/enquiry?intent=help&topic=other");
    await fill(page, `<img src=x onerror="window.__xss=1"> ' OR 1=1 --`);
    await page.getByRole("button", { name: "Check my request" }).click();
    await expect(page.locator(".req-summary")).toContainText("<img src=x");
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(await page.evaluate(() => (window as any).__xss)).toBeUndefined();
  });

  test("help request never carries shop fields, price intent or the note in the URL", async ({ page }) => {
    await page.goto(`${FX}/enquiry?intent=help&topic=supply&product=stylish-stitcher`);
    await expect(page.getByRole("group", { name: "Who should reply?" })).toHaveCount(0);
    await expect(page.getByText(/share my number|permission/i)).toHaveCount(0);
    await fill(page, "secretnote123");
    const sent = posts(page);
    await page.getByRole("button", { name: "Check my request" }).click();
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    const b = sent[0].postDataJSON();
    expect(b.intent).toBe("help");
    expect(b.shopShare).toBeUndefined();
    expect(b.recipient).toEqual({ type: "jtech" });
    expect(page.url()).not.toContain("secretnote123");
  });

  test("draft scope: the same task and machine restores; a different machine does not (and discards the single-slot draft)", async ({ page }) => {
    await page.goto("/enquiry?intent=help&topic=repair&product=traditional&variant=head");
    await fill(page, "private note A");
    await page.waitForURL(/resume=1/);
    await page.goto("/enquiry?intent=help&topic=repair&product=traditional&variant=head&resume=1");
    await expect(page.locator("#req-phone")).toHaveValue("9876543210");
    await expect(page.locator("#req-note")).toHaveValue("private note A");
    await page.goto("/enquiry?intent=help&topic=repair&product=traditional&variant=set&resume=1");
    await expect(page.locator("#req-phone")).toHaveValue("");
    await expect(page.locator("#req-note")).toHaveValue("");
  });

  test("a help draft is not restored into a price request and vice versa", async ({ page }) => {
    await page.goto("/enquiry?intent=help&topic=repair");
    await fill(page, "x");
    await page.waitForURL(/resume=1/);
    await page.goto("/enquiry?intent=price&product=embroidery&resume=1");
    await expect(page.locator("#req-note")).toHaveCount(0);
    await expect(page.locator("#req-phone")).toHaveValue("");
  });

  test("server refusal keeps the note and shows it at the field", async ({ page }) => {
    await page.goto("/enquiry?intent=help&topic=other");
    await fill(page, "keep me");
    await page.route("**/api/enquiries", (r) => r.fulfill({ status: 422, contentType: "application/json", body: JSON.stringify({ errors: { note: "too_long" } }) }));
    await page.getByRole("button", { name: "Check my request" }).click();
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.locator("#req-note")).toHaveValue("keep me");
    await expect(page.locator(".error-summary, [role=alert]").first()).toBeVisible();
  });

  test("network failure and 500 leave the form usable with a message", async ({ page }) => {
    await page.goto("/enquiry?intent=help&topic=other");
    await fill(page, "keep me");
    await page.route("**/api/enquiries", (r) => r.abort());
    await page.getByRole("button", { name: "Check my request" }).click();
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.locator("[role=alert], .error-summary").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "We received your request" })).toHaveCount(0);
  });
});

test.describe("pages and copy", () => {
  test("traditional page: variants state no unconfirmed facts; no price/model/photo claims", async ({ page }) => {
    await page.goto("/machines/traditional");
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/₹|\bRs\b|warranty of|years|best|better than|Usha|Singer|reviews?\b.*\d/i);
    await expect(page.locator("main img")).toHaveCount(0);
  });
  test("support never offers a serial field, upload, or published repair steps", async ({ page }) => {
    for (const m of ["", "?model=traditional", "?model=embroidery", "?model=stylish-stitcher", "?model=unsure"]) {
      await page.goto(`/support${m}`);
      await expect(page.locator('input[type="file"], input[name*="serial" i]')).toHaveCount(0);
      expect(await page.locator("main").innerText()).not.toMatch(/step 1|thread the|replace the (belt|needle)/i);
    }
  });
  test("design task never shows for traditional or stylish via direct enquiry URL either", async ({ page }) => {
    await page.goto("/enquiry?intent=help&product=stylish-stitcher");
    await expect(page.locator(".help-pick__list a[href*='topic=design']")).toHaveCount(0);
    await page.goto("/enquiry?intent=help&topic=design&product=traditional");
    // direct deep link for a mismatched task: must not lie about a design file for a household machine
    // QA-1 fix: the machine is dropped, so the request reads as a design file with "I'm not sure".
    await expect(page.locator(".req-context")).not.toContainText(/traditional|black/i);
  });
  test("Kannada: no English leaks on the new pages (headings and CTAs)", async ({ page }) => {
    await page.context().addCookies([{ name: "lang", value: "kn", url: "http://127.0.0.1:3100" }]);
    for (const p of ["/machines/home-sewing", "/machines/traditional", "/embroidery-work?place=Dharwad&for=orders", "/enquiry?intent=help&topic=lessons", "/enquiry?intent=help"]) {
      await page.goto(p);
      const heads = await page.locator("main h1, main h2, main h3, main a.btn, main button").allInnerTexts();
      const latin = heads.filter((h) => /[A-Za-z]{4,}/.test(h.replace(/Jtech|Stylish Stitcher|PIN|Dharwad/g, "")));
      expect(latin, p).toEqual([]);
    }
  });
});

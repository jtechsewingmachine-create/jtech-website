import { test, expect, type Page, type Request } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// F-16 QA (round 1). Independent of the Builder's spec. Synthetic data only.
//  - FX 3101: fixture shops, NAMED_SHOPS on (Playwright webServer).
//  - BASE 3100: production-like.
//  - LIVE 3300: started here on the same build, reading a fixture file this spec rewrites, so a shop can be
//    really paused or re-revised mid-flow (S03) instead of simulated. It uses the FX API (8091).
const BASE = "http://127.0.0.1:3100";
const FX = "http://127.0.0.1:3101";
const FXAPI = "http://127.0.0.1:8091";
const LIVE = "http://127.0.0.1:3300";
const SECRET = "test-proxy-secret";
const PRICE = "/enquiry?intent=price&product=embroidery";
const NAMED = `${PRICE}&recipient=TST-DHW`;

const key = () => `qa_${Math.random().toString(36).slice(2)}_${Date.now()}_xxxxxxxx`;
const share = { granted: true, shopId: "TST-DHW", revision: 2, purpose: "price", noticeVersion: "response-en-v1" };
const baseReq = {
  intent: "price",
  productId: "embroidery",
  locale: "en-IN",
  place: { town: "Dharwad" },
  phone: "9000000001",
  reply: "call",
  recipient: { type: "named_shop", id: "TST-DHW", revision: 2 },
  noticeVersion: "response-en-v1",
  shopShare: share,
};

const posts = (page: Page) => {
  const seen: Request[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/api/enquiries")) seen.push(r);
  });
  return seen;
};
const body = (r: Request) => JSON.parse(r.postData() ?? "{}");

async function fillBasics(page: Page) {
  await expect(page.getByRole("button", { name: /Check my request|ಪರಿಶೀಲಿಸಿ/ })).toBeEnabled();
  await page.fill("#req-place", "Dharwad");
  await page.fill("#req-phone", "9876543210");
  await page.locator("#req-reply-call").check();
}
const check = (page: Page) => page.getByRole("button", { name: "Check my request" }).click();
const send = (page: Page) => page.getByRole("button", { name: "Send request" }).click();
const confirmScan = async (page: Page, url: string) => {
  await page.goto(url);
  await page.getByRole("button", { name: "Yes, remember this shop" }).click();
};

// ---------------------------------------------------------------- API (through the proxy on FX)
test.describe("named-shop API, through the proxy", () => {
  const post = (request: import("@playwright/test").APIRequestContext, data: unknown, headers: Record<string, string> = {}, base = FX) =>
    request.post(`${base}/api/enquiries`, { data: data as object, headers: { "Idempotency-Key": key(), ...headers } });

  test("baseline: a correct named-shop request is stored and the receipt leaks nothing about the shop or buyer", async ({ request }) => {
    const r = await post(request, baseReq);
    expect(r.status()).toBe(201);
    const j = await r.json();
    expect(Object.keys(j).sort()).toEqual(["recipient", "reference", "reply", "state"]);
    expect(j.recipient).toBe("named_shop");
    expect(JSON.stringify(j)).not.toMatch(/9000000001|TST-DHW|Dharwad/);
  });

  test("bad shapes never 500 and never share: revision/id/shopShare variants", async ({ request }) => {
    const variants: [string, unknown][] = [
      ["revision float", { ...baseReq, recipient: { ...baseReq.recipient, revision: 2.5 } }],
      ["revision string", { ...baseReq, recipient: { ...baseReq.recipient, revision: "2" } }],
      ["revision huge", { ...baseReq, recipient: { ...baseReq.recipient, revision: 1e30 } }],
      ["revision zero", { ...baseReq, recipient: { ...baseReq.recipient, revision: 0 } }],
      ["revision negative", { ...baseReq, recipient: { ...baseReq.recipient, revision: -2 } }],
      ["id lowercase", { ...baseReq, recipient: { ...baseReq.recipient, id: "tst-dhw" } }],
      ["id trailing space", { ...baseReq, recipient: { ...baseReq.recipient, id: "TST-DHW " } }],
      ["id sqli", { ...baseReq, recipient: { ...baseReq.recipient, id: "' OR 1=1 --" } }],
      ["id xss", { ...baseReq, recipient: { ...baseReq.recipient, id: "<script>alert(1)</script>" } }],
      ["id 5000 chars", { ...baseReq, recipient: { ...baseReq.recipient, id: "A".repeat(5000) } }],
      ["shopShare null", { ...baseReq, shopShare: null }],
      ["shopShare array", { ...baseReq, shopShare: [] }],
      ["shopShare string", { ...baseReq, shopShare: "yes" }],
      ["shopShare granted string", { ...baseReq, shopShare: { ...share, granted: "true" } }],
      ["shopShare extra field", { ...baseReq, shopShare: { ...share, price: 1 } }],
      ["shopShare other purpose", { ...baseReq, shopShare: { ...share, purpose: "demo" } }],
      ["shopShare other revision", { ...baseReq, shopShare: { ...share, revision: 1 } }],
      ["shopShare other notice", { ...baseReq, shopShare: { ...share, noticeVersion: "response-kn-v1" } }],
      ["shopShare lowercase shop", { ...baseReq, shopShare: { ...share, shopId: "tst-dhw" } }],
      ["named with demo intent", { ...baseReq, intent: "visit" }],
          ];
    for (const [name, data] of variants) {
      const r = await post(request, data);
      expect([400, 409, 422], `${name} -> ${r.status()}`).toContain(r.status());
      const text = await r.text();
      expect(text, name).not.toMatch(/panic|goroutine|\.go:|runtime error/);
    }
    // The valid control still works, so the above refusals are not a general failure.
    expect((await post(request, baseReq)).status()).toBe(201);
  });

  test("S02: a granted shopShare with recipient jtech shares nothing and is not stored as a named request", async ({ request }) => {
    const r = await post(request, { ...baseReq, recipient: { type: "jtech" } });
    // Either refused or accepted as a plain Jtech request; it must never be a named receipt.
    if (r.status() === 201) expect((await r.json()).recipient).toBe("jtech");
    else expect([400, 422]).toContain(r.status());
  });

  test("S02: jtech recipient carrying a named id/revision is not a named request", async ({ request }) => {
    const r = await post(request, { ...baseReq, recipient: { type: "jtech", id: "TST-DHW", revision: 2 }, shopShare: undefined });
    if (r.status() === 201) expect((await r.json()).recipient).toBe("jtech");
  });

  test("forged check headers cannot make a paused shop acceptable (proxy and direct API)", async ({ request }) => {
    const paused = { ...baseReq, recipient: { type: "named_shop", id: "TST-PAUSED", revision: 1 }, shopShare: { ...share, shopId: "TST-PAUSED", revision: 1 } };
    for (const h of ["ok TST-PAUSED@1", "ok TST-PAUSED@1 ", "OK TST-PAUSED@1"]) {
      expect((await post(request, paused, { "X-Recipient-Check": h })).status(), h).toBe(409);
    }
    // Direct to the API: no secret, wrong secret. The header must not be believed.
    expect([403, 409]).toContain((await post(request, paused, { "X-Recipient-Check": "ok TST-PAUSED@1" }, FXAPI)).status());
    expect([403, 409]).toContain((await post(request, paused, { "X-Recipient-Check": "ok TST-PAUSED@1", "X-Proxy-Secret": "wrong" }, FXAPI)).status());
    // Direct to the API with a header for a shop that is fine: still needs the secret.
    const ok = await post(request, baseReq, { "X-Recipient-Check": "ok TST-DHW@2" }, FXAPI);
    expect([403, 409]).toContain(ok.status());
    // A forged header on a request that the proxy judges "changed" (stale revision) is overridden, not merged.
    const stale = { ...baseReq, recipient: { ...baseReq.recipient, revision: 1 }, shopShare: { ...share, revision: 1 } };
    expect((await post(request, stale, { "X-Recipient-Check": "ok TST-DHW@1" })).status()).toBe(409);
  });

  test("case-variant duplicate keys cannot smuggle a different recipient past the proxy check", async ({ request }) => {
    const paused = { type: "named_shop", id: "TST-PAUSED", revision: 1 };
    const pausedShare = { ...share, shopId: "TST-PAUSED", revision: 1 };
    const raw = (s: string) => request.post(`${FX}/api/enquiries`, { data: s, headers: { "Idempotency-Key": key(), "Content-Type": "application/json" } });
    const ok = JSON.stringify({ ...baseReq });
    // proxy sees the good shop, Go may see a later case-variant
    const mix1 = ok.slice(0, -1) + `,"Recipient":${JSON.stringify(paused)},"ShopShare":${JSON.stringify(pausedShare)}}`;
    let r = await raw(mix1);
    expect([400, 409, 422], `mix1 ${r.status()}`).toContain(r.status());
    // proxy sees jtech, Go may see a later named variant
    const j = JSON.stringify({ ...baseReq, recipient: { type: "jtech" }, shopShare: undefined });
    const mix2 = j.slice(0, -1) + `,"RECIPIENT":${JSON.stringify(baseReq.recipient)},"SHOPSHARE":${JSON.stringify(share)}}`;
    r = await raw(mix2);
    expect([400, 409, 422], `mix2 ${r.status()}`).toContain(r.status());
    // trailing garbage after the object
    r = await raw(ok + " {}");
    expect([400, 409, 422]).toContain(r.status());
  });

  test("replay: same key + same body returns the same receipt; same key with a changed shopShare is a conflict", async ({ request }) => {
    const k = key();
    const send1 = (data: unknown) => request.post(`${FX}/api/enquiries`, { data: data as object, headers: { "Idempotency-Key": k } });
    const a = await send1(baseReq);
    expect(a.status()).toBe(201);
    const ref = (await a.json()).reference;
    const b = await send1(baseReq);
    expect(b.status()).toBe(200);
    expect((await b.json()).reference).toBe(ref);
    const c = await send1({ ...baseReq, recipient: { type: "jtech" }, shopShare: undefined });
    expect(c.status()).toBe(409);
    expect((await c.json()).error).not.toBe("recipient_changed"); // a key conflict is not a paused shop
  });

  test("rate-limit and honeypot still win over named-shop paths (no fake receipt)", async ({ request }) => {
    const r = await post(request, { ...baseReq, website: "http://spam" });
    expect(r.status()).toBe(422);
  });

  test("production-like: named-shop request refused with the switch off, even with forged check header", async ({ request }) => {
    const r = await post(request, baseReq, { "X-Recipient-Check": "ok TST-DHW@2" }, BASE);
    expect(r.status()).toBe(422);
    expect((await r.json()).errors).toEqual({ recipient: "unavailable" });
  });
});

// ---------------------------------------------------------------- ?shop= prompt
test.describe("?shop= prompt (fixtures)", () => {
  test.use({ baseURL: FX });
  const prompt = (page: Page) => page.locator(".shop-intro");

  test("S06: every odd code shape either shows 'not found' or nothing, never a business, never a script", async ({ page }) => {
    const dialogs: string[] = [];
    page.on("dialog", (d) => {
      dialogs.push(d.message());
      void d.dismiss();
    });
    const shapes = [
      "", " ", "%20", "%00", "%E0%A4%A", "__proto__", "constructor", "toString", "TST-PAUSED", "tst-paused", "ZZ", "A",
      "TST-SEW%00", "TST-SEW%0A", "TST-SEW'", "TST-SEW;", "TST-SEW--", "'%20OR%201=1%20--", "<img src=x onerror=alert(1)>",
      "%3Cscript%3Ealert(1)%3C/script%3E", "A".repeat(500), "TST-SEW".padEnd(60, "X"), "ಟೆಸ್ಟ್", "😀", "TST%E2%80%91SEW", "TST-ſEW", "TST-SEW%2F..%2F",
    ];
    for (const s of shapes) {
      const res = await page.goto(`/?shop=${s}`);
      expect(res?.status(), s).toBeLessThan(500);
      const text = (await prompt(page).allInnerTexts()).join(" ");
      expect(text, s).not.toMatch(/Fixture Paused|\[object|undefined|null/);
      if (text) expect(text, s).toMatch(/couldn't find this shop code|Did this shop help you/);
    }
    expect(dialogs).toEqual([]);
  });

  test("S06: a code with surrounding spaces / lower case / repeated param resolves to the one public shop only", async ({ page }) => {
    await page.goto("/?shop=%20tst-sew%20");
    await expect(prompt(page)).toContainText("Fixture Sewing Stockist · TST-SEW");
    // repeated: the first one wins, the second is never shown
    await page.goto("/?shop=TST-SEW&shop=TST-HUB");
    await expect(prompt(page)).toContainText("TST-SEW");
    await expect(prompt(page)).not.toContainText("TST-HUB");
    // array form must not crash
    const r = await page.goto("/?shop[]=TST-SEW");
    expect(r?.status()).toBeLessThan(500);
  });

  test("S06: unknown/paused code, then continue: nothing stored, no discount/attribution on a later request", async ({ page }) => {
    await page.goto("/machines/embroidery?shop=TST-PAUSED");
    await prompt(page).getByRole("button", { name: "Continue without a shop" }).click();
    expect(await page.evaluate(() => sessionStorage.getItem("jt-intro"))).toBeNull();
    await page.goto(PRICE);
    await fillBasics(page);
    await expect(page.locator("#req-shop")).toHaveValue("");
    const sent = posts(page);
    await check(page);
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(body(sent[0]).introduction).toBeUndefined();
  });

  test("prompt: reload before choosing asks again; reload after choosing does not; Back does not re-ask", async ({ page }) => {
    await page.goto("/machines/embroidery?shop=TST-SEW");
    await page.reload();
    await expect(prompt(page)).toContainText("Did this shop help you?");
    await prompt(page).getByRole("button", { name: "Yes, remember this shop" }).click();
    await page.reload();
    await expect(prompt(page)).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem("jt-intro"))).toContain("TST-SEW");
    await page.goto("/machines");
    await page.goBack();
    await expect(prompt(page)).toHaveCount(0);
    await page.goBack().catch(() => {});
  });

  test("S10: switching language on the prompt page keeps the question and the code (not silently dropped)", async ({ page }) => {
    await page.goto("/machines/embroidery?shop=TST-SEW");
    const href = await page.locator("header .lang-switch").getAttribute("href");
    await page.locator("header .lang-switch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    // Either the prompt is still there in Kannada, or the choice was kept; the visitor must not lose the scan unasked.
    const stillAsked = await prompt(page).count();
    const kept = await page.evaluate(() => sessionStorage.getItem("jt-intro"));
    expect(stillAsked > 0 || kept, `lang link ${href}: prompt gone and nothing saved`).toBeTruthy();
  });

  test("S10: language switch after confirming keeps the confirmed shop in the form", async ({ page }) => {
    await confirmScan(page, "/machines/embroidery?shop=TST-SEW");
    await page.goto(PRICE);
    await fillBasics(page);
    await page.locator("header .lang-switch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator("#req-shop")).toHaveValue("Fixture Sewing Stockist (TST-SEW)");
    await expect(page.locator("#req-place")).toHaveValue("Dharwad");
  });

  test("S06/two scans: A confirmed, then B confirmed replaces A; the form shows B only", async ({ page }) => {
    await confirmScan(page, "/?shop=TST-SEW");
    await confirmScan(page, "/?shop=TST-HUB");
    await page.goto(PRICE);
    await expect(page.locator("#req-shop")).toHaveValue("Fixture Demo Site (TST-HUB)");
  });

  test("two scans: A confirmed, then B declined: A should not be silently erased by an unrelated scan (observation)", async ({ page }) => {
    await confirmScan(page, "/?shop=TST-SEW");
    await page.goto("/?shop=TST-HUB");
    await prompt(page).getByRole("button", { name: "Continue without a shop" }).click();
    await page.goto(PRICE);
    await fillBasics(page);
    // Declining B is a statement about B. A stays the visitor's confirmed choice.
    await expect(page.locator("#req-shop")).toHaveValue("Fixture Sewing Stockist (TST-SEW)");
  });

  test("two scans: A confirmed, then a stale/unknown code dismissed: A should survive", async ({ page }) => {
    await confirmScan(page, "/?shop=TST-SEW");
    await page.goto("/?shop=ZZZ9");
    await prompt(page).getByRole("button", { name: "Continue without a shop" }).click();
    await page.goto(PRICE);
    await fillBasics(page);
    await expect(page.locator("#req-shop")).toHaveValue("Fixture Sewing Stockist (TST-SEW)");
  });

  test("intro form: editing and clearing; source qr_confirmed only for the untouched text", async ({ page }) => {
    await confirmScan(page, "/?shop=TST-SEW");
    await page.goto(PRICE);
    await fillBasics(page);
    // type, then retype the identical text: treated as the visitor's own words
    await page.locator("#req-shop").pressSequentially("x");
    await page.keyboard.press("Backspace"); // same text again, but typed by the visitor
    await expect(page.locator("#req-shop")).toHaveValue("Fixture Sewing Stockist (TST-SEW)");
    const sent = posts(page);
    await check(page);
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(body(sent[0]).introduction.source).toBe("manual");
  });

  test("intro form: whitespace-only shop text is not sent as an introduction", async ({ page }) => {
    await confirmScan(page, "/?shop=TST-SEW");
    await page.goto(PRICE);
    await fillBasics(page);
    await page.fill("#req-shop", "     ");
    const sent = posts(page);
    await check(page);
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(body(sent[0]).introduction).toBeUndefined();
  });

  test("intro form: injection text in the shop box is sent as plain text and never executed on review", async ({ page }) => {
    const dialogs: string[] = [];
    page.on("dialog", (d) => {
      dialogs.push(d.message());
      void d.dismiss();
    });
    await page.goto(PRICE);
    await fillBasics(page);
    await page.fill("#req-shop", "<img src=x onerror=alert(1)>'; DROP TABLE x;--");
    await check(page);
    await expect(page.locator(".req-summary")).toContainText("<img src=x");
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(dialogs).toEqual([]);
  });

  test("S01: scanned shop A that is also the named recipient stays two independent fields", async ({ page }) => {
    await confirmScan(page, "/?shop=TST-DHW");
    await page.goto(NAMED);
    await fillBasics(page);
    await expect(page.locator("#req-shop")).toHaveValue("Fixture Partner Shop (TST-DHW)");
    // The scan alone must not pre-select sharing: choose Jtech only → nothing shared, introduction kept.
    await page.getByRole("group", { name: "Who should reply?" }).getByLabel(/Jtech directly/).check();
    const sent = posts(page);
    await check(page);
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    const b = body(sent[0]);
    expect(b.recipient).toEqual({ type: "jtech" });
    expect(b.shopShare).toBeUndefined();
    expect(b.introduction).toEqual({ source: "qr_confirmed", nameOrCode: "Fixture Partner Shop (TST-DHW)" });
  });

  test("scan then Cancel clears the remembered shop; Home from receipt too", async ({ page }) => {
    await confirmScan(page, "/?shop=TST-SEW");
    await page.goto(PRICE);
    await fillBasics(page);
    await check(page);
    await page.getByRole("button", { name: /Cancel and go home/ }).click();
    await page.waitForURL(/\/$/);
    expect(await page.evaluate(() => sessionStorage.getItem("jt-intro"))).toBeNull();
  });

  test("shared phone: after the receipt no phone, place, shop or share remains in session storage", async ({ page }) => {
    await confirmScan(page, "/?shop=TST-SEW");
    await page.goto(NAMED);
    await fillBasics(page);
    await page.getByLabel(/Jtech may share my number/).check();
    await check(page);
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    const dump = await page.evaluate(() => JSON.stringify({ s: { ...sessionStorage }, l: { ...localStorage }, c: document.cookie }));
    expect(dump).not.toMatch(/9876543210|98765 43210|Dharwad|Sewing Stockist|TST-SEW/);
    // Reload of the receipt: still no personal data, and the next visitor's form is empty.
    await page.goto(PRICE);
    await expect(page.locator("#req-shop")).toHaveValue("");
    await expect(page.locator("#req-phone")).toHaveValue("");
  });

  test("S07: private/blocked storage: confirm does not error, form still usable, manual entry works", async ({ browser }) => {
    const ctx = await browser.newContext({ baseURL: FX });
    await ctx.addInitScript(() => {
      Object.defineProperty(window, "sessionStorage", { get() { throw new Error("blocked"); } });
    });
    const page = await ctx.newPage();
    const errs: string[] = [];
    page.on("pageerror", (e) => errs.push(e.message));
    await page.goto("/?shop=TST-SEW");
    await page.getByRole("button", { name: "Yes, remember this shop" }).click();
    await page.goto(PRICE);
    await fillBasics(page);
    await page.fill("#req-shop", "TST-SEW");
    await check(page);
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    // WebKit reports prefetches cut off by navigation as "access control checks": not a page error.
    expect(errs.filter((e) => !/blocked|due to access control checks/.test(e))).toEqual([]);
    await ctx.close();
  });
});

// ---------------------------------------------------------------- named-shop page
test.describe("named-shop page (fixtures)", () => {
  test.use({ baseURL: FX });

  test("recipient param variants: only an active agreed shop changes the page", async ({ page }) => {
    const plain = ["", "&recipient=", "&recipient=TST-HUB", "&recipient=TST-REP", "&recipient=TST-PAUSED", "&recipient=ZZZ", "&recipient=%20TST-DHW",
      "&recipient=TST-DHW%00", "&recipient=__proto__", "&recipient=<script>", "&recipient=A".padEnd(80, "A")];
    for (const q of plain) {
      const res = await page.goto(`${PRICE}${q}`);
      expect(res?.status(), q).toBeLessThan(500);
      await expect(page.getByRole("group", { name: "Who should reply?" }), q).toHaveCount(0);
    }
    for (const intent of ["video", "visit"]) {
      await page.goto(`/enquiry?intent=${intent}&product=embroidery&recipient=TST-DHW&site=TST-HUB`);
      await expect(page.getByRole("group", { name: "Who should reply?" }), intent).toHaveCount(0);
    }
    await page.goto(`${PRICE}&recipient=TST-DHW&recipient=TST-HUB`);
    await expect(page.getByRole("group", { name: "Who should reply?" })).toBeVisible();
    // Builder: the public code is case-insensitive, like ?shop= (QA note in qa-r1.md).
    await page.goto(`${PRICE}&recipient=tst-dhw`);
    await expect(page.getByRole("group", { name: "Who should reply?" })).toBeVisible();
  });

  test("S02: Edit from review, switch to Jtech, re-review: the second payload is Jtech only with a fresh key", async ({ page }) => {
    await page.goto(NAMED);
    await fillBasics(page);
    await page.getByLabel(/Jtech may share my number/).check();
    await check(page);
    await expect(page.locator(".req-summary")).toContainText("Shared with Fixture Partner Shop");
    await page.getByRole("button", { name: /Edit|Change/ }).first().click();
    await page.getByRole("group", { name: "Who should reply?" }).getByLabel(/Jtech directly/).check();
    const sent = posts(page);
    await check(page);
    await expect(page.locator(".req-summary")).not.toContainText("Shared with");
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(body(sent[0]).recipient).toEqual({ type: "jtech" });
    expect(body(sent[0]).shopShare).toBeUndefined();
  });

  test("S02: Edit from review, untick the permission: cannot re-review with the shop selected", async ({ page }) => {
    await page.goto(NAMED);
    await fillBasics(page);
    const box = page.getByLabel(/Jtech may share my number/);
    await box.check();
    await check(page);
    await page.getByRole("button", { name: /Edit|Change/ }).first().click();
    await box.uncheck();
    await check(page);
    await expect(page.locator(".error-summary")).toBeVisible();
    await expect(page.locator(".req-summary")).toHaveCount(0);
  });

  test("S02: reload on review keeps the choice and the permission; a double click sends once or returns the same receipt", async ({ page }) => {
    await page.goto(NAMED);
    await fillBasics(page);
    await page.getByLabel(/Jtech may share my number/).check();
    await check(page);
    await page.reload();
    await expect(page.locator(".req-summary")).toContainText("Shared with Fixture Partner Shop");
    const sent = posts(page);
    await page.getByRole("button", { name: "Send request" }).dblclick();
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    const keys = new Set(sent.map((r) => r.headers()["idempotency-key"]));
    expect(keys.size).toBe(1);
    const refs = await page.locator(".req-ref, [translate=no]").allInnerTexts();
    expect(refs.join(" ")).toMatch(/JT-/);
  });

  test("S02: a stored draft with the permission ticked cannot revive sharing on a page without the named shop", async ({ page }) => {
    await page.goto(NAMED);
    await fillBasics(page);
    await page.getByLabel(/Jtech may share my number/).check();
    await page.goto(`${PRICE}&resume=1`); // same task, no recipient
    await expect(page.getByRole("group", { name: "Who should reply?" })).toHaveCount(0);
    const sent = posts(page);
    if (await page.getByRole("button", { name: "Check my request" }).count()) await check(page);
    await expect(page.locator(".req-summary")).toBeVisible();
    await expect(page.locator(".req-summary")).not.toContainText("Shared with");
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(body(sent[0]).recipient).toEqual({ type: "jtech" });
    expect(body(sent[0]).shopShare).toBeUndefined();
  });

  test("S10: language switch on the edit step keeps details but a ticked permission must be re-read in the new language", async ({ page }) => {
    await page.goto(NAMED);
    await fillBasics(page);
    await page.getByLabel(/Jtech may share my number/).check();
    await page.locator("header .lang-switch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator("#req-place")).toHaveValue("Dharwad");
    // S10: "Recheck recipient, notice and task-specific assent". If the box is still ticked, the notice shown now
    // is the Kannada one; the sent noticeVersion must match what is on screen.
    const sent = posts(page);
    await page.getByRole("button", { name: /ಪರಿಶೀಲಿಸಿ/ }).click();
    const sendBtn = page.getByRole("button", { name: "ಕೋರಿಕೆ ಕಳಿಸಿ" });
    if (await sendBtn.count()) {
      await sendBtn.click();
      await expect(page.locator(".req-ref")).toBeVisible();
      expect(body(sent[0]).shopShare.noticeVersion).toBe("response-kn-v1");
      expect(body(sent[0]).noticeVersion).toBe("response-kn-v1");
    }
  });

  test("Kannada named page has no leftover placeholders or English fragments in the new strings", async ({ page }) => {
    await page.goto(NAMED);
    await page.locator("header .lang-switch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await fillBasics(page);
    const main = await page.locator("main").innerText();
    expect(main).not.toMatch(/\{[a-z]+\}/);
    await page.getByRole("button", { name: /ಪರಿಶೀಲಿಸಿ/ }).click();
    const err = await page.locator(".error-summary").innerText();
    expect(err).not.toMatch(/\{[a-z]+\}|undefined/);
  });

  test("named page at 320px in Kannada does not overflow", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(NAMED);
    await page.locator("header .lang-switch").click();
    await fillBasics(page);
    await page.getByRole("button", { name: /ಪರಿಶೀಲಿಸಿ/ }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test("production-like: ?recipient= on 3100 never offers sharing and a stored draft cannot revive it", async ({ page }) => {
    await page.goto(`${BASE}${NAMED}`);
    await fillBasics(page);
    await page.evaluate(() => {
      const k = Object.keys(sessionStorage).find((x) => x !== "jt-intro");
      if (k) {
        const v = JSON.parse(sessionStorage.getItem(k)!);
        if (v.draft) {
          v.draft.to = "shop";
          v.draft.share = true;
        }
        sessionStorage.setItem(k, JSON.stringify(v));
      }
    });
    await page.goto(`${BASE}${PRICE}&resume=1`);
    const sent = posts(page);
    await page.fill("#req-place", "Dharwad");
    await page.fill("#req-phone", "9876543210");
    await page.locator("#req-reply-call").check();
    await check(page);
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(body(sent[0]).recipient).toEqual({ type: "jtech" });
    expect(body(sent[0]).shopShare).toBeUndefined();
  });
});

// ---------------------------------------------------------------- live fixture mutation (real pause, revision bump)
test.describe("live fixture changes (port 3300)", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "jt-qa-"));
  const file = path.join(dir, "shops.json");
  // One server and one fixture file per Playwright project, so projects running in parallel never share a "live" shop.
  let live = LIVE;
  const L = (p: string) => `${live}${p}`;
  let proc: ChildProcess | undefined;
  const shops = (over: Record<string, unknown> = {}, name = "Fixture Partner Shop") => ({
    listings: [
      { code: "TST-DHW", name, town: "Dharwad", pins: ["580008"], capabilities: ["price", "home"], named: true, revision: 2, checked: "2026-12-01", active: true, ...over },
      { code: "TST-SEW", name: "Fixture Sewing Stockist", town: "Hubballi", capabilities: ["home"], checked: "2026-12-01", active: true },
    ],
  });
  const set = (over: Record<string, unknown> = {}, name?: string) => writeFileSync(file, JSON.stringify(shops(over, name)));

  test.beforeAll(async ({}, info) => {
    const port = 3300 + ["desktop", "mobile", "webkit"].indexOf(info.project.name);
    live = `http://127.0.0.1:${port}`;
    set();
    const web = path.resolve(__dirname, "../../web");
    proc = spawn(process.execPath, [path.join(web, "node_modules/next/dist/bin/next"), "start", "-p", String(port)], {
      cwd: web,
      env: { ...process.env, API_ORIGIN: FXAPI, PROXY_SECRET: SECRET, SHOP_FIXTURES: file, NAMED_SHOPS: "on" },
      stdio: "ignore",
    });
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(live)).ok) return;
      } catch {}
      await new Promise((r) => setTimeout(r, 1000));
    }
    throw new Error("live server did not start");
  });
  test.afterAll(() => {
    proc?.kill();
  });

  test("S03 real pause while reviewing: 409 message, nothing shared, details kept, Jtech works, shop option gone", async ({ page }) => {
    set();
    await page.goto(L(NAMED));
    await fillBasics(page);
    await page.getByLabel(/Jtech may share my number/).check();
    await check(page);
    set({ active: false });
    const sent = posts(page);
    await send(page);
    await expect(page.locator(".error-summary")).toContainText("can't take requests right now");
    await expect(page.getByRole("group", { name: "Who should reply?" })).toHaveCount(0);
    await expect(page.locator("#req-phone")).toHaveValue("9876543210");
    // reload while paused: the page itself no longer offers the shop
    await page.reload();
    await expect(page.getByRole("group", { name: "Who should reply?" })).toHaveCount(0);
    await expect(page.locator("#req-phone")).toHaveValue("9876543210");
    // The paused shop's name must not stay on screen as a recipient anywhere on the page
    await expect(page.locator("main")).not.toContainText("Jtech or Fixture Partner Shop");
    await check(page);
    await expect(page.locator(".req-summary")).toContainText("Jtech directly");
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(body(sent[0]).recipient.type).toBe("named_shop");
    expect(body(sent[sent.length - 1]).recipient).toEqual({ type: "jtech" });
  });

  test("S03: a revision bump (terms changed) while two tabs are open: neither stale tab can share", async ({ browser }) => {
    set();
    const ctx = await browser.newContext();
    const a = await ctx.newPage();
    const b = await ctx.newPage();
    for (const p of [a, b]) {
      await p.goto(L(NAMED));
      await fillBasics(p);
      await p.getByLabel(/Jtech may share my number/).check();
    }
    set({ revision: 3 });
    for (const p of [a, b]) {
      await check(p);
      await send(p);
      await expect(p.locator(".error-summary")).toContainText("can't take requests right now");
    }
    // A fresh page now offers rev 3 and a fresh, unticked box.
    const c = await ctx.newPage();
    await c.goto(L(NAMED));
    await fillBasics(c);
    await expect(c.getByLabel(/Jtech may share my number/)).not.toBeChecked();
    const sent = posts(c);
    await c.getByLabel(/Jtech may share my number/).check();
    await check(c);
    await send(c);
    await expect(c.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(body(sent[0]).recipient.revision).toBe(3);
    await ctx.close();
  });

  test("S03: a committed request still gets its receipt when the shop is paused before the resend", async ({ request }) => {
    set();
    const k = key();
    const go = () => request.post(`${live}/api/enquiries`, { data: baseReq, headers: { "Idempotency-Key": k } });
    const first = await go();
    expect(first.status()).toBe(201);
    const ref = (await first.json()).reference;
    set({ active: false });
    const again = await go();
    expect(again.status()).toBe(200);
    expect((await again.json()).reference).toBe(ref);
    // But a NEW request to the paused shop is refused.
    const fresh = await request.post(`${live}/api/enquiries`, { data: baseReq, headers: { "Idempotency-Key": key() } });
    expect(fresh.status()).toBe(409);
  });

  test("a retired shop code never names a different business: code reused for another shop", async ({ page }) => {
    set({ active: false });
    await page.goto(L("/?shop=TST-DHW"));
    await expect(page.locator(".shop-intro")).toContainText("We couldn't find this shop code");
    await expect(page.locator(".shop-intro")).not.toContainText("Fixture Partner");
  });

  test("shop name with replacement-pattern characters is displayed literally in the prompt and the form", async ({ page }) => {
    set({}, "Rs$&Shop $' $` $$ end");
    await page.goto(L("/?shop=TST-DHW"));
    await expect(page.locator(".shop-intro")).toContainText("Rs$&Shop $' $` $$ end · TST-DHW");
    await page.getByRole("button", { name: "Yes, remember this shop" }).click();
    await expect(page.locator(".shop-intro")).toContainText("We'll mention Rs$&Shop $' $` $$ end when you ask.");
    set();
  });

  test("shop name with markup is escaped in prompt, form and review", async ({ page }) => {
    const dialogs: string[] = [];
    page.on("dialog", (d) => {
      dialogs.push(d.message());
      void d.dismiss();
    });
    set({}, `<img src=x onerror=alert(1)>"'`);
    await page.goto(L("/?shop=TST-DHW"));
    await expect(page.locator(".shop-intro")).toContainText("<img src=x");
    await page.getByRole("button", { name: "Yes, remember this shop" }).click();
    await page.goto(L(NAMED));
    await fillBasics(page);
    await page.getByLabel(/Jtech may share my number/).check();
    await check(page);
    await expect(page.locator(".req-summary")).toContainText("<img src=x");
    expect(dialogs).toEqual([]);
    set();
  });
});

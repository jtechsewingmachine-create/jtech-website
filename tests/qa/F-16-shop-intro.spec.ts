import { test, expect, type Page, type Request } from "@playwright/test";

// F-16: shop introduction (`?shop=`), manual recovery, named-shop recipient behind NAMED_SHOPS.
// Acceptance IDs from the handoff's acceptance.csv (S01, S02, S03, S06, S07, S10). Synthetic fixtures only:
// FX (3101) has tests/fixtures/shops.json with NAMED_SHOPS and visits on; BASE (3100) is production-like.
const BASE = "http://127.0.0.1:3100";
const FX = "http://127.0.0.1:3101";
const PRICE = "/enquiry?intent=price&product=embroidery";
const NAMED = `${PRICE}&recipient=TST-DHW`;

const posts = (page: Page) => {
  const seen: Request[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/api/enquiries")) seen.push(r);
  });
  return seen;
};
const body = (r: Request) => JSON.parse(r.postData() ?? "{}");

async function fillBasics(page: Page) {
  await expect(page.getByRole("button", { name: /Check my request|ವಿವರ ಪರಿಶೀಲಿಸಿ/ })).toBeEnabled();
  await page.fill("#req-place", "Dharwad");
  await page.fill("#req-phone", "9876543210");
  await page.locator("#req-reply-call").check();
}
const check = (page: Page) => page.getByRole("button", { name: "Check my request" }).click();
const send = (page: Page) => page.getByRole("button", { name: "Send request" }).click();

test.describe("shop introduction (fixtures)", () => {
  test.use({ baseURL: FX });

  test("S01: scan A, confirm, ask Jtech only: A is an introduction, never a recipient; nothing shared", async ({ page }) => {
    await page.goto("/machines/embroidery?shop=TST-SEW");
    const prompt = page.locator(".shop-intro");
    await expect(prompt.getByRole("heading", { name: "Did this shop help you?" })).toBeVisible();
    await expect(prompt).toContainText("Fixture Sewing Stockist · TST-SEW. A scan alone shares no personal information.");
    await expect(prompt.getByRole("button", { name: "Continue without a shop" })).toBeVisible();
    await prompt.getByRole("button", { name: "Yes, remember this shop" }).click();
    await expect(page).toHaveURL(/\/machines\/embroidery$/); // the code leaves the address
    await expect(prompt).toContainText("We'll mention Fixture Sewing Stockist when you ask.");

    await page.getByRole("link", { name: "Ask for price with delivery" }).click();
    await fillBasics(page);
    await expect(page.locator("#req-shop")).toHaveValue("Fixture Sewing Stockist (TST-SEW)");
    await expect(page.locator("#req-shop-scan")).toContainText("From the shop code you scanned");
    await expect(page.getByRole("group", { name: "Who should reply?" })).toHaveCount(0); // introducer ≠ recipient
    const sent = posts(page);
    await check(page);
    await expect(page.locator(".req-summary")).toContainText("Jtech directly");
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    const b = body(sent[0]);
    expect(b.recipient).toEqual({ type: "jtech" });
    expect(b.shopShare).toBeUndefined();
    expect(b.introduction).toEqual({ source: "qr_confirmed", nameOrCode: "Fixture Sewing Stockist (TST-SEW)" });
    // Shared phone: the receipt clears the remembered shop.
    expect(await page.evaluate(() => sessionStorage.getItem("jt-intro"))).toBeNull();
  });

  test("S06: unknown, paused, malformed codes never show a business; removing a recognised code forgets it", async ({ page }) => {
    for (const code of ["ZZZ9", "TST-PAUSED", "<script>", "tst-hub-extra-long-code-xx"]) {
      await page.goto(`/?shop=${encodeURIComponent(code)}`);
      const prompt = page.locator(".shop-intro");
      await expect(prompt.getByRole("heading", { name: "We couldn't find this shop code" })).toBeVisible();
      await expect(prompt).not.toContainText("Fixture");
      await prompt.getByRole("button", { name: "Continue without a shop" }).click();
      await expect(prompt).toHaveCount(0);
      await expect(page).toHaveURL(/\/$/);
    }
    // A lower-case code is the same public code.
    await page.goto("/?shop=tst-sew");
    await page.getByRole("button", { name: "Yes, remember this shop" }).click();
    await page.goto(PRICE);
    await fillBasics(page);
    await expect(page.locator("#req-shop")).toHaveValue("Fixture Sewing Stockist (TST-SEW)");
    await page.getByRole("button", { name: "Clear" }).click();
    await expect(page.locator("#req-shop")).toHaveValue("");
    expect(await page.evaluate(() => sessionStorage.getItem("jt-intro"))).toBeNull();
    const sent = posts(page);
    await check(page);
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(body(sent[0]).introduction).toBeUndefined();
  });

  test("an edited scanned shop is sent as the visitor's own text (manual)", async ({ page }) => {
    await page.goto("/?shop=TST-SEW");
    await page.getByRole("button", { name: "Yes, remember this shop" }).click();
    await page.goto(PRICE);
    await fillBasics(page);
    await page.fill("#req-shop", "Fixture Sewing Stockist, Hubballi");
    await expect(page.locator("#req-shop-scan")).toHaveCount(0);
    const sent = posts(page);
    await check(page);
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(body(sent[0]).introduction).toEqual({ source: "manual", nameOrCode: "Fixture Sewing Stockist, Hubballi" });
  });

  test("S07: a new device with storage blocked: type the shop's code by hand; no sign-in, no delay", async ({ browser }) => {
    const ctx = await browser.newContext({ baseURL: FX });
    await ctx.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new Error("blocked");
      };
    });
    const page = await ctx.newPage();
    await page.goto("/machines/embroidery?shop=TST-SEW");
    await page.getByRole("button", { name: "Yes, remember this shop" }).click(); // cannot be kept; no error
    await page.goto(PRICE);
    await fillBasics(page);
    await expect(page.locator("#req-shop")).toHaveValue("");
    await page.fill("#req-shop", "TST-SEW");
    const sent = posts(page);
    await check(page);
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(body(sent[0]).introduction).toEqual({ source: "manual", nameOrCode: "TST-SEW" });
    await ctx.close();
  });

  test("S02: named shop needs an explicit, unticked-by-default permission; changing recipient asks again", async ({ page }) => {
    await page.goto(NAMED);
    await expect(page.locator(".req-context")).toContainText("You choose: Jtech, or Jtech and Fixture Partner Shop");
    await fillBasics(page);
    const group = page.getByRole("group", { name: "Who should reply?" });
    await expect(group.getByLabel(/Jtech and Fixture Partner Shop/)).toBeChecked();
    const box = page.getByLabel("Jtech may share my number, town and request with Fixture Partner Shop (TST-DHW).");
    await expect(box).not.toBeChecked();
    await expect(page.locator(".req-share")).toContainText("Your mobile number, your town and this price request");
    await check(page);
    await expect(page.locator(".error-summary")).toContainText("Tick the box to let Fixture Partner Shop reply, or choose Jtech directly.");
    await expect(box).toHaveAttribute("aria-invalid", "true");

    await box.check();
    await group.getByLabel(/Jtech directly/).check(); // change of recipient…
    await group.getByLabel(/Jtech and Fixture Partner Shop/).check();
    await expect(box).not.toBeChecked(); // …needs a fresh choice
    await box.check();

    const sent = posts(page);
    await check(page);
    await expect(page.locator(".req-summary")).toContainText("Jtech and Fixture Partner Shop");
    await expect(page.locator(".req-summary")).toContainText("Shared with Fixture Partner Shop");
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    await expect(page.locator(".req-next")).toContainText("Jtech or Fixture Partner Shop checks your request");
    const b = body(sent[0]);
    expect(b.recipient).toEqual({ type: "named_shop", id: "TST-DHW", revision: 2 });
    expect(b.shopShare).toEqual({ granted: true, shopId: "TST-DHW", revision: 2, purpose: "price", noticeVersion: "response-en-v1" });
  });

  test("S02: choosing Jtech on the named page shares nothing", async ({ page }) => {
    await page.goto(NAMED);
    await fillBasics(page);
    await page.getByRole("group", { name: "Who should reply?" }).getByLabel(/Jtech directly/).check();
    await expect(page.locator(".req-share")).toHaveCount(0);
    const sent = posts(page);
    await check(page);
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(body(sent[0]).recipient).toEqual({ type: "jtech" });
    expect(body(sent[0]).shopShare).toBeUndefined();
  });

  test("S02: the server refuses missing or mismatched permission when the page is bypassed", async ({ request }) => {
    const base = {
      intent: "price",
      productId: "embroidery",
      locale: "en-IN",
      place: { town: "Dharwad" },
      phone: "9000000001",
      reply: "call",
      recipient: { type: "named_shop", id: "TST-DHW", revision: 2 },
      noticeVersion: "response-en-v1",
    };
    const key = () => `k_${Math.random().toString(36).slice(2)}_xxxxxxxxxxxxxxxx`;
    const post = (data: object) => request.post(`${FX}/api/enquiries`, { data, headers: { "Idempotency-Key": key() } });
    const share = { granted: true, shopId: "TST-DHW", revision: 2, purpose: "price", noticeVersion: "response-en-v1" };

    let r = await post(base);
    expect(r.status()).toBe(422);
    expect((await r.json()).errors).toEqual({ shopShare: "required" });
    r = await post({ ...base, shopShare: { ...share, shopId: "TST-HUB" } });
    expect((await r.json()).errors).toEqual({ shopShare: "required" });
    r = await post({ ...base, shopShare: { ...share, granted: false } });
    expect((await r.json()).errors).toEqual({ shopShare: "required" });
    // A stale revision, a paused shop or a shop that never agreed: 409, nothing shared.
    for (const recipient of [
      { type: "named_shop", id: "TST-DHW", revision: 1 },
      { type: "named_shop", id: "TST-PAUSED", revision: 1 },
      { type: "named_shop", id: "TST-REP", revision: 1 },
    ]) {
      r = await post({ ...base, recipient, shopShare: { ...share, shopId: recipient.id, revision: recipient.revision } });
      expect(r.status(), recipient.id).toBe(409);
      expect(await r.json()).toEqual({ error: "recipient_changed" });
    }
    // A forged check header from the browser is ignored: the proxy sets its own.
    r = await request.post(`${FX}/api/enquiries`, {
      data: { ...base, recipient: { type: "named_shop", id: "TST-PAUSED", revision: 1 }, shopShare: { ...share, shopId: "TST-PAUSED", revision: 1 } },
      headers: { "Idempotency-Key": key(), "X-Recipient-Check": "ok TST-PAUSED@1" },
    });
    expect(r.status()).toBe(409);
    // Video requests always go to Jtech.
    r = await post({ ...base, intent: "video", shopShare: share });
    expect((await r.json()).errors).toEqual({ recipient: "unavailable" });
  });

  test("S03: the shop is paused while the buyer reviews: nothing shared, details kept, Jtech offered", async ({ page }) => {
    await page.goto(NAMED);
    await fillBasics(page);
    await page.getByLabel(/Jtech may share my number/).check();
    await check(page);
    // Simulate the pause: the listing the server sees is no longer eligible.
    await page.route("**/api/enquiries", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      const b = JSON.parse(route.request().postData()!);
      b.recipient.id = b.shopShare.shopId = "TST-PAUSED";
      b.recipient.revision = b.shopShare.revision = 1;
      await route.continue({ postData: JSON.stringify(b) });
    });
    await send(page);
    const alert = page.locator(".error-summary");
    await expect(alert).toContainText("Fixture Partner Shop can't take requests right now, so nothing was shared.");
    await expect(page.getByRole("group", { name: "Who should reply?" })).toHaveCount(0);
    await expect(page.locator("#req-place")).toHaveValue("Dharwad");
    await expect(page.locator("#req-phone")).toHaveValue("9876543210");
    // UI-2: the page summary follows: the shop leaves the address and "Who will reply?" says Jtech.
    await expect(page).not.toHaveURL(/recipient=/);
    await expect(page.locator(".req-context")).toContainText("Jtech directly");
    await expect(alert).toContainText("Fixture Partner Shop can't take requests right now");
    await page.unroute("**/api/enquiries");
    const sent = posts(page);
    await check(page);
    await expect(page.locator(".req-summary")).toContainText("Jtech directly");
    await send(page);
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    expect(body(sent[0]).recipient).toEqual({ type: "jtech" });
  });

  test("CR-2: a stored permission for another shop or revision is never carried over", async ({ page }) => {
    await page.goto(NAMED);
    await fillBasics(page);
    await page.getByLabel(/Jtech may share my number/).check();
    await page.waitForURL(/resume=1/);
    // The stored tick names an older revision of the shop (as if the listing changed since).
    await page.evaluate(() => {
      const raw = JSON.parse(sessionStorage.getItem("jt-request")!);
      raw.draft.shareFor = "TST-DHW@1";
      sessionStorage.setItem("jt-request", JSON.stringify(raw));
    });
    await page.reload();
    await expect(page.locator("#req-phone")).toHaveValue("9876543210");
    const group = page.getByRole("group", { name: "Who should reply?" });
    await expect(group.getByLabel(/Jtech directly/)).toBeChecked();
    await expect(page.locator("#req-share")).toHaveCount(0);
  });

  test("UI-1: a shop link that no longer works says so and offers Jtech", async ({ page }) => {
    for (const code of ["TST-PAUSED", "NOPE-123"]) {
      await page.goto(`${PRICE}&recipient=${code}`);
      await expect(page.locator(".req-note")).toContainText("That shop can't take requests on the website right now");
      await expect(page.locator(".req-context")).toContainText("Jtech directly");
      await expect(page.getByRole("group", { name: "Who should reply?" })).toHaveCount(0);
      await expect(page.locator("main")).not.toContainText("Fixture Paused Shop");
    }
    await page.goto(PRICE);
    await expect(page.locator(".req-note")).toHaveCount(0);
  });

  test("S10: language switch keeps the confirmed introduction and rebuilds the permission in the new notice", async ({ page }) => {
    await page.goto("/machines/embroidery?shop=TST-SEW");
    await page.getByRole("button", { name: "Yes, remember this shop" }).click();
    await page.goto(NAMED);
    await fillBasics(page);
    await expect(page.locator("#req-shop")).toHaveValue("Fixture Sewing Stockist (TST-SEW)");
    await page.getByLabel(/Jtech may share my number/).check();
    await check(page);
    await page.locator("header .lang-switch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator(".req-summary")).toContainText("Jtech ಮತ್ತು Fixture Partner Shop");
    await expect(page.locator(".req-summary")).toContainText("Fixture Sewing Stockist (TST-SEW)");
    const sent = posts(page);
    await page.getByRole("button", { name: "ಕೋರಿಕೆ ಕಳಿಸಿ" }).click();
    await expect(page.locator(".req-ref")).toBeVisible();
    const b = body(sent[0]);
    expect(b.noticeVersion).toBe("response-kn-v1");
    expect(b.shopShare.noticeVersion).toBe("response-kn-v1");
    expect(b.introduction.source).toBe("qr_confirmed");
  });

  test("the shop list offers 'Ask this shop for a price' only for an agreed shop", async ({ page }) => {
    await page.goto("/locations?place=Dharwad");
    const partner = page.locator(".shop-card", { hasText: "Fixture Partner Shop" });
    await expect(partner.getByRole("link", { name: /Ask this shop for a price/ })).toHaveAttribute(
      "href",
      "/enquiry?intent=price&product=embroidery&place=Dharwad&recipient=TST-DHW",
    );
    const repair = page.locator(".shop-card", { hasText: "Fixture Repair Point" });
    await expect(repair.getByRole("link", { name: /Ask this shop/ })).toHaveCount(0);
    await page.goto("/locations?place=Hubballi");
    await expect(page.getByRole("link", { name: /Ask this shop for a price/ })).toHaveCount(0);
  });

  test("320px: prompt and permission box fit", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/?shop=TST-SEW");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.goto(NAMED);
    await fillBasics(page);
    await check(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe("production-like (named shops off, no listings)", () => {
  test("a shop code shows 'not found' and the named-shop link is plain Jtech", async ({ page }) => {
    await page.goto(`${BASE}/?shop=TST-SEW`);
    await expect(page.getByRole("heading", { name: "We couldn't find this shop code" })).toBeVisible();
    await page.goto(`${BASE}${NAMED}`);
    await expect(page.getByRole("group", { name: "Who should reply?" })).toHaveCount(0);
    await expect(page.locator(".req-context")).toContainText("Jtech directly");
  });

  test("a hand-made named-shop request is refused while the switch is off", async ({ request }) => {
    const r = await request.post(`${BASE}/api/enquiries`, {
      headers: { "Idempotency-Key": `k_${Date.now()}_off_xxxxxxxxxxxxxxxx` },
      data: {
        intent: "price",
        productId: "embroidery",
        locale: "en-IN",
        place: { town: "Dharwad" },
        phone: "9000000001",
        reply: "call",
        recipient: { type: "named_shop", id: "TST-DHW", revision: 2 },
        noticeVersion: "response-en-v1",
        shopShare: { granted: true, shopId: "TST-DHW", revision: 2, purpose: "price", noticeVersion: "response-en-v1" },
      },
    });
    expect(r.status()).toBe(422);
    expect((await r.json()).errors).toEqual({ recipient: "unavailable" });
  });
});

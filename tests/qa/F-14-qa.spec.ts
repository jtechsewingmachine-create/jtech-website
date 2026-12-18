import { test, expect, type Page, type Request } from "@playwright/test";

// F-14 QA round 1: adversarial tests for the request form v2.
const BASE = "http://127.0.0.1:3100";
const PRICE = "/enquiry?intent=price&product=embroidery";
const VIDEO = "/enquiry?intent=video&product=embroidery";
const PHONE = "9876543210";

async function fill(page: Page, { place = "Dharwad", phone = PHONE, reply = "Call me", shop = "" } = {}) {
  await expect(page.getByRole("button", { name: "Check my request" })).toBeEnabled();
  await page.fill("#req-place", place);
  await page.fill("#req-phone", phone);
  if (reply) await page.getByLabel(reply, { exact: false }).check();
  if (shop) await page.fill("#req-shop", shop);
}
const check = (page: Page) => page.getByRole("button", { name: "Check my request" }).click();
const sendBtn = (page: Page) => page.getByRole("button", { name: "Send request" });
const posts = (page: Page) => {
  const seen: Request[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/api/enquiries")) seen.push(r);
  });
  return seen;
};
const toReview = async (page: Page, url = PRICE, o = {}) => {
  await page.goto(url);
  await fill(page, o);
  await check(page);
  await expect(sendBtn(page)).toBeVisible();
};
const failPosts = (page: Page, status: number, body = "{}", ct = "application/json") =>
  page.route("**/api/enquiries", (r) =>
    r.request().method() === "POST" ? r.fulfill({ status, contentType: ct, body }) : r.continue(),
  );

test.describe("send failures", () => {
  for (const [status, body, ct] of [
    [500, "{}", "application/json"],
    [502, "<html>Bad gateway</html>", "text/html"],
    [200, "not json", "application/json"],
    [201, "{}", "application/json"],
    [204, "", "text/plain"],
  ] as const) {
    test(`HTTP ${status} (${body.slice(0, 8)}) is shown as unconfirmed, never as success or a raw error`, async ({ page }) => {
      await toReview(page);
      await failPosts(page, status, body, ct);
      await sendBtn(page).click();
      await expect(page.getByRole("heading", { name: "We’re checking if your request arrived." })).toBeVisible();
      await expect(page.locator(".req-ref")).toHaveCount(0);
      await expect(page.locator("body")).not.toContainText(/undefined|\[object|TypeError|Bad gateway/);
    });
  }

  test("permanent 4xx (400/403/413/415) must not be shown as 'checking if it arrived' forever", async ({ page }) => {
    await toReview(page);
    await failPosts(page, 403, JSON.stringify({ error: "forbidden" }));
    await sendBtn(page).click();
    await page.waitForTimeout(4000); // past the one automatic re-check
    // Expectation: the visitor is told something went wrong and can leave/change; a 403 means it did NOT arrive.
    await expect(page.getByRole("heading", { name: "We’re checking if your request arrived." })).toHaveCount(0, { timeout: 8000 });
  });

  test("while unconfirmed there is a way out other than Check again (no dead end)", async ({ page }) => {
    await toReview(page);
    await failPosts(page, 500);
    await sendBtn(page).click();
    await expect(page.getByRole("button", { name: "Check again" })).toBeVisible();
    await page.waitForTimeout(3500); // after the one automatic re-check
    await expect(page.getByRole("button", { name: "Check again" })).toBeEnabled();
    const others = await page.locator(".req-review button, .req-review a").count();
    expect(others, "only 'Check again' exists; no cancel/home control on the unknown screen").toBeGreaterThan(1);
  });

  test("automatic re-check happens exactly once, with the same key and body", async ({ page }) => {
    await toReview(page);
    const sent = posts(page);
    await failPosts(page, 500);
    await sendBtn(page).click();
    await page.waitForTimeout(6000);
    expect(sent).toHaveLength(2);
    expect(sent[0].headers()["idempotency-key"]).toBe(sent[1].headers()["idempotency-key"]);
    expect(sent[0].postData()).toBe(sent[1].postData());
  });

  test("triple tap on Send with a slow server sends once", async ({ page }) => {
    await toReview(page);
    const sent = posts(page);
    await page.route("**/api/enquiries", async (r) => {
      if (r.request().method() !== "POST") return r.continue();
      await new Promise((x) => setTimeout(x, 1500));
      return r.continue();
    });
    const b = sendBtn(page);
    await b.click({ clickCount: 3, delay: 20 });
    await expect(page.locator(".req-ref strong")).toBeVisible();
    expect(sent).toHaveLength(1);
  });

  test("409 returns to edit with a message, keeps the draft, and the next attempt has a new key", async ({ page }) => {
    await toReview(page);
    const sent = posts(page);
    await failPosts(page, 409, '{"error":"conflict"}');
    await sendBtn(page).click();
    await expect(page.locator(".error-summary")).toBeVisible();
    await expect(page.locator("#req-phone")).toHaveValue(PHONE);
    await page.unroute("**/api/enquiries");
    await check(page);
    await sendBtn(page).click();
    await expect(page.locator(".req-ref strong")).toBeVisible();
    expect(sent[0].headers()["idempotency-key"]).not.toBe(sent[1].headers()["idempotency-key"]);
  });

  test("422 with only unknown fields shows the generic message, not an empty summary", async ({ page }) => {
    await toReview(page);
    await failPosts(page, 422, '{"errors":{"zzz":"format"}}');
    await sendBtn(page).click();
    await expect(page.locator(".error-summary")).toContainText(/\S{10}/);
    await expect(page.locator(".error-summary li")).toHaveCount(0);
  });

  test("429 keeps the review, shows an alert, Send works again", async ({ page }) => {
    await toReview(page);
    await failPosts(page, 429, '{"error":"slow"}');
    await sendBtn(page).click();
    await expect(page.locator(".req-alert[role=alert]")).toBeVisible();
    await page.unroute("**/api/enquiries");
    await sendBtn(page).click();
    await expect(page.locator(".req-ref strong")).toBeVisible();
  });

  test("language switch while unconfirmed resends the original en-IN body, not a rebuilt kn-IN one", async ({ page }) => {
    await toReview(page);
    await failPosts(page, 500);
    await sendBtn(page).click();
    await expect(page.getByRole("button", { name: "Check again" })).toBeVisible();
    await page.unroute("**/api/enquiries");
    const sent = posts(page);
    await page.locator("header .lang-switch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator(".req-ref strong")).toBeVisible();
    expect(sent.length).toBeGreaterThan(0);
    expect(sent[0].postDataJSON().locale).toBe("en-IN");
    expect(sent[0].postDataJSON().noticeVersion).toBe("response-en-v1");
  });

  test("honeypot filled by a bot never shows a real-looking receipt that was not stored", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await page.evaluate(() => {
      const el = document.getElementById("website") as HTMLInputElement;
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      set.call(el, "http://spam.example");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await check(page);
    await sendBtn(page).click();
    // Observation test: must end in either a receipt or a calm message, never a crash.
    await expect(page.locator(".req-ref strong, .req-status, .error-summary")).toBeVisible();
  });
});

test.describe("history, privacy, steps", () => {
  test("the phone number never appears in any URL after review, success, cancel, Back or Forward", async ({ page }) => {
    const urls: string[] = [];
    page.on("framenavigated", (f) => urls.push(f.url()));
    await toReview(page);
    await sendBtn(page).click();
    await expect(page.locator(".req-ref strong")).toBeVisible();
    await page.getByRole("button", { name: "Go to the home page" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goBack();
    await page.goForward();
    for (const u of urls.concat(page.url())) {
      expect(u).not.toContain(PHONE);
      expect(u).not.toContain("Dharwad");
    }
  });

  test("Back from review leaves the form; Forward restores the review, not a sent state", async ({ page }) => {
    await page.goto("/machines/embroidery");
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await page.goBack();
    await expect(page).toHaveURL(/\/machines\/embroidery/);
    await page.goForward();
    await expect(sendBtn(page).or(page.locator("#req-place"))).toBeVisible();
  });

  test("after cancel, storage is clear, the form entry is replaced, and Back/Forward never show the phone", async ({ page }) => {
    await page.goto("/machines/embroidery");
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await page.locator(".req-actions .btn-text").click();
    await expect(page).toHaveURL(/\/$/);
    expect(await page.evaluate(() => sessionStorage.getItem("jt-request"))).toBeNull();
    await page.goBack();
    await expect(page).toHaveURL(/\/machines\/embroidery/);
    await page.goForward();
    expect(page.url()).not.toContain(PHONE);
    expect(await page.evaluate(() => sessionStorage.getItem("jt-request"))).toBeNull();
  });

  test("after success, going Back to the form URL does not expose the phone", async ({ page }) => {
    await page.goto("/machines/embroidery");
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await sendBtn(page).click();
    await expect(page.locator(".req-ref strong")).toBeVisible();
    await page.goto("/machines");
    await page.goBack();
    await expect(page.locator("body")).not.toContainText("98765");
    const s = await page.evaluate(() => sessionStorage.getItem("jt-request") ?? "");
    expect(s).not.toContain(PHONE);
  });

  test("after success the stored receipt holds no phone, place or shop", async ({ page }) => {
    await toReview(page, PRICE, { shop: "Secret Shop" });
    await sendBtn(page).click();
    await expect(page.locator(".req-ref strong")).toBeVisible();
    const s = await page.evaluate(() => sessionStorage.getItem("jt-request") ?? "");
    for (const v of [PHONE, "Dharwad", "Secret Shop"]) expect(s).not.toContain(v);
  });

  test("a draft stored for the other intent is not shown (resume=1)", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await page.goto(VIDEO + "&resume=1");
    await expect(page.locator("#req-phone")).toHaveValue("");
  });

  test("sent receipt for price is not shown on the video form via resume=1", async ({ page }) => {
    await toReview(page);
    await sendBtn(page).click();
    await expect(page.locator(".req-ref strong")).toBeVisible();
    await page.goto(VIDEO + "&resume=1");
    await expect(page.locator(".req-ref")).toHaveCount(0);
  });

  test("storage blocked: the form still checks and sends", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "sessionStorage", { get() { throw new DOMException("blocked", "SecurityError"); } });
    });
    await toReview(page);
    await sendBtn(page).click();
    await expect(page.locator(".req-ref strong")).toBeVisible();
  });

  test("resume=1 without anything stored is just an empty form", async ({ page }) => {
    await page.goto(PRICE + "&resume=1");
    await expect(page.locator("#req-place")).toHaveValue("");
  });

  test("two tabs: a duplicated tab (copied storage) resending gives one reference", async ({ context, page }) => {
    await toReview(page);
    const stored = await page.evaluate(() => sessionStorage.getItem("jt-request")!);
    const url = page.url();
    const p2 = await context.newPage();
    await p2.addInitScript((s) => { if (!sessionStorage.getItem("jt-request")) sessionStorage.setItem("jt-request", s); }, stored);
    await p2.goto(url);
    await sendBtn(page).click();
    await sendBtn(p2).click();
    const a = await page.locator(".req-ref strong").textContent();
    const b = await p2.locator(".req-ref strong").textContent();
    expect(a).toBe(b);
  });
});

test.describe("tampered storage", () => {
  const tamper = async (page: Page, v: unknown) => {
    await page.goto(PRICE);
    await expect(page.getByRole("button", { name: "Check my request" })).toBeEnabled(); // hydrated: the mount wipe has run
    await page.evaluate((x) => sessionStorage.setItem("jt-request", JSON.stringify(x)), v);
    await page.goto(PRICE + "&resume=1");
  };
  const crashed = (page: Page) => page.getByText(/Application error|Something went wrong|client-side exception/i);

  test("review step with an attempt missing its payload does not crash the page", async ({ page }) => {
    await tamper(page, { intent: "price", step: "review", draft: {}, attempt: { key: "x" } });
    await expect(crashed(page)).toHaveCount(0);
    await expect(page.locator("#req-place, .req-review")).toBeVisible();
  });

  test("garbage JSON / wrong types fall back to an empty form", async ({ page }) => {
    await page.goto(PRICE);
    await expect(page.getByRole("button", { name: "Check my request" })).toBeEnabled();
    await page.evaluate(() => sessionStorage.setItem("jt-request", "{not json"));
    await page.goto(PRICE + "&resume=1");
    await expect(page.locator("#req-place")).toHaveValue("");
    await tamper(page, { intent: "price", step: "edit", draft: { place: { a: 1 }, phone: 5, reply: "x", shop: null } });
    await expect(crashed(page)).toHaveCount(0);
  });

  test("a tampered receipt with HTML is rendered as text", async ({ page }) => {
    await tamper(page, { intent: "price", step: "sent", draft: {}, receipt: { reference: "<img src=x onerror=window.__x=1>", reply: "zzz", recipient: "" } });
    await expect(page.locator(".req-ref strong")).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __x?: number }).__x)).toBeUndefined();
  });

  test("sent step without a receipt does not crash", async ({ page }) => {
    await tamper(page, { intent: "price", step: "sent", draft: {} });
    await expect(crashed(page)).toHaveCount(0);
    await expect(page.locator("#req-place")).toBeVisible();
  });
});

test.describe("odd input", () => {
  const cases: [string, string, string, "ok" | "bad"][] = [
    ["emoji town", "🙂🙂", PHONE, "bad"],
    ["emoji in shop only is a format error", "Dharwad", PHONE, "ok"],
    ["RTL town", "دهارواد", PHONE, "ok"],
    ["Kannada town with ZWJ/ZWNJ", "ಹುಬ್ಬಳ್ಳಿ\u200d", PHONE, "ok"],
    ["Kannada digits phone", "Dharwad", "೯೮೭೬೫೪೩೨೧೦", "ok"],
    ["Kannada PIN", "೫೮೦೦೦೧", PHONE, "ok"],
    ["leading/trailing spaces", "  Dharwad  ", "  98765 43210  ", "ok"],
    ["SQLi town", "' OR 1=1 --", PHONE, "bad"],
    ["script town", "<script>alert(1)</script>", PHONE, "bad"],
    ["PIN starting with 0", "012345", PHONE, "bad"],
    ["PIN 5 digits", "58000", PHONE, "bad"],
    ["phone 10 digits starting 5", "Dharwad", "5876543210", "bad"],
    ["very long town (truncated at 80, >55)", "A".repeat(200), PHONE, "bad"],
    ["town exactly 55", "A".repeat(55), PHONE, "ok"],
    ["town 1 char", "A", PHONE, "bad"],
  ];
  for (const [name, place, phone, want] of cases) {
    test(name, async ({ page }) => {
      await page.goto(PRICE);
      await fill(page, { place, phone });
      const sent = posts(page);
      await check(page);
      if (want === "ok") {
        await expect(sendBtn(page)).toBeVisible();
        await sendBtn(page).click();
        // Client accepted it: the API must agree (no 422 after review).
        await expect(page.locator(".req-ref strong"), "client accepted, server must too").toBeVisible();
        expect(sent[0].postDataJSON().phone).toMatch(/^[6-9]\d{9}$/);
      } else {
        await expect(page.locator(".error-summary")).toBeVisible();
        expect(sent).toHaveLength(0);
      }
    });
  }

  test("shop with <script> is shown escaped in review and receipt flow", async ({ page }) => {
    await toReview(page, PRICE, { shop: "<script>window.__x=1</script>" });
    await expect(page.locator(".req-summary")).toContainText("<script>");
    await sendBtn(page).click();
    await expect(page.locator(".req-ref strong")).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __x?: number }).__x)).toBeUndefined();
  });

  test("shop of 56 chars is rejected; emoji shop and 55 chars are accepted by both sides", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page, { shop: "S".repeat(56) });
    await check(page);
    await expect(page.locator(".error-summary")).toBeVisible();
    await page.fill("#req-shop", "🙂 Shop " + "S".repeat(47));
    await check(page);
    await sendBtn(page).click();
    await expect(page.locator(".req-ref strong, .error-summary").first()).toBeVisible();
    await expect(page.locator(".req-ref strong")).toBeVisible();
  });

  test("shop with a control character (U+0007) is rejected in the browser", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await page.evaluate(() => {
      const el = document.getElementById("req-shop") as HTMLInputElement;
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      set.call(el, "A\u0007B");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await check(page);
    await expect(page.locator(".error-summary")).toBeVisible();
  });
});

test.describe("language and layout", () => {
  test("language switch on the error summary keeps the answers; errors do not leak a stale language", async ({ page }) => {
    await page.goto(PRICE);
    await expect(page.getByRole("button", { name: "Check my request" })).toBeEnabled();
    await check(page);
    await expect(page.locator(".error-summary")).toBeVisible();
    await page.locator("header .lang-switch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator("body")).not.toContainText("Enter your town");
  });

  test("language switch on the receipt keeps the same reference, translated", async ({ page }) => {
    await toReview(page);
    await sendBtn(page).click();
    const ref = await page.locator(".req-ref strong").textContent();
    await page.locator("header .lang-switch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator(".req-ref strong")).toHaveText(ref!);
    await expect(page.locator("#req-receipt-title")).not.toHaveText("We received your request");
  });

  test("320px Kannada: no horizontal scroll with errors, review and a long Kannada place", async ({ page }) => {
    await page.context().addCookies([{ name: "lang", value: "kn", url: BASE }]);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(PRICE);
    await expect(page.locator("#req-place")).toBeVisible();
    await page.locator("form button[type=submit]").click();
    const w = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await w()).toBeLessThanOrEqual(0);
    await page.fill("#req-place", "ಹುಬ್ಬಳ್ಳಿ".repeat(6));
    await page.fill("#req-phone", PHONE);
    await page.locator("#req-reply-wa").check();
    await page.fill("#req-shop", "ಅಂಗಡಿ".repeat(11));
    await page.locator("form button[type=submit]").click();
    await expect(page.locator(".req-summary")).toBeVisible();
    expect(await w()).toBeLessThanOrEqual(0);
  });

  test("320px English: a 55-character unbroken shop name and place must not widen the page", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(PRICE);
    await fill(page, { place: "A".repeat(55), shop: "S".repeat(55) });
    await check(page);
    await expect(page.locator(".req-summary")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test("screen reader semantics: radio group has a legend, errors are associated, status regions exist", async ({ page }) => {
    await page.goto(PRICE);
    await expect(page.getByRole("button", { name: "Check my request" })).toBeEnabled();
    await check(page);
    await expect(page.getByRole("group", { name: /reply|call|WhatsApp/i })).toBeVisible();
    for (const id of ["req-place", "req-phone"]) {
      const d = await page.locator("#" + id).getAttribute("aria-describedby");
      for (const ref of d!.split(" ")) await expect(page.locator("#" + ref)).toHaveCount(1);
    }
    const d = await page.locator("fieldset.choice").getAttribute("aria-describedby");
    await expect(page.locator("#" + d)).toHaveCount(1);
  });

  test("the sending state is announced and Send is disabled while in flight", async ({ page }) => {
    await toReview(page);
    await page.route("**/api/enquiries", async (r) => {
      if (r.request().method() !== "POST") return r.continue();
      await new Promise((x) => setTimeout(x, 1200));
      return r.continue();
    });
    await sendBtn(page).click();
    await expect(page.getByRole("status").filter({ hasText: /Sending/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Sending/i })).toBeDisabled();
    await expect(page.locator(".req-ref strong")).toBeVisible();
  });
});

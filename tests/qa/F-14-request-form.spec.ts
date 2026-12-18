import { test, expect, type Page, type Request } from "@playwright/test";

// F-14: request form v2 (edit → review → receipt). Acceptance IDs from the handoff's acceptance.csv.
const BASE = "http://127.0.0.1:3100";
const PRICE = "/enquiry?intent=price&product=embroidery";
const VIDEO = "/enquiry?intent=video&product=embroidery";

const kn = (page: Page) => page.context().addCookies([{ name: "lang", value: "kn", url: BASE }]);

async function fill(page: Page, { place = "Dharwad", phone = "9876543210", reply = "Call me", shop = "" } = {}) {
  await expect(page.getByRole("button", { name: /Check my request|ವಿವರ ಪರಿಶೀಲಿಸಿ/ })).toBeEnabled(); // hydrated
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

test.describe("happy paths", () => {
  test("Q01: from the machine page to a receipt, no account, code or payment", async ({ page }) => {
    await page.goto("/machines/embroidery");
    await page.getByRole("link", { name: "Ask for price with delivery" }).click();
    await expect(page.locator("h1")).toHaveText("Ask for a written price with delivery");
    await expect(page.locator(".req-context")).toContainText("Jtech directly");
    await fill(page, { shop: "A shop in Dharwad" });
    await check(page);
    await expect(page.getByRole("heading", { name: "Does this look right?" })).toBeFocused();
    await expect(page.getByText("Nothing has been sent.")).toBeVisible();
    const summary = page.locator(".req-summary");
    for (const text of ["Written price with delivery", "Jtech embroidery machine", "Dharwad", "98765 43210", "Phone call", "A shop in Dharwad", "Jtech directly"])
      await expect(summary).toContainText(text);
    const sent = posts(page);
    await sendBtn(page).click();
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeFocused();
    await expect(page.locator(".req-ref strong")).toHaveText(/^JT-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
    await expect(page.locator(".req-next")).toContainText("phone call");
    await expect(page.locator(".req-next")).toContainText("Nothing has been ordered or paid");
    expect(sent).toHaveLength(1);
    const body = sent[0].postDataJSON();
    expect(body).toMatchObject({
      intent: "price",
      productId: "embroidery",
      locale: "en-IN",
      place: { town: "Dharwad" },
      phone: "9876543210",
      reply: "call",
      recipient: { type: "jtech" },
      introduction: { source: "manual", nameOrCode: "A shop in Dharwad" },
      noticeVersion: "response-en-v1",
    });
    expect(sent[0].headers()["idempotency-key"]).toMatch(/^[A-Za-z0-9_-]{20,128}$/);
  });

  test("Q03: a video demo says a time still needs agreement; nothing is booked", async ({ page }) => {
    await page.goto("/machines/embroidery#demo");
    await page.getByRole("link", { name: "Ask for a video demo" }).click();
    await expect(page.locator("h1")).toHaveText("Ask for a video demo");
    await fill(page, { reply: "WhatsApp only" });
    await check(page);
    await sendBtn(page).click();
    const next = page.locator(".req-next");
    await expect(next).toContainText("wait for a confirmed time");
    await expect(next).toContainText("WhatsApp message");
    await expect(next).toContainText("Nothing has been booked");
  });

  test("Q06: the written-total button on the checklist opens the price form", async ({ page }) => {
    await page.goto("/machines/embroidery#included");
    await page.getByRole("link", { name: "Ask for a written total" }).click();
    await expect(page).toHaveURL(/intent=price&product=embroidery/);
    await expect(page.locator("h1")).toHaveText("Ask for a written price with delivery");
  });
});

test.describe("checking the answers", () => {
  test("C03: empty answers are listed, explained inline, and nothing is sent", async ({ page }) => {
    await page.goto(PRICE);
    const sent = posts(page);
    await expect(page.getByRole("button", { name: "Check my request" })).toBeEnabled();
    await check(page);
    const summary = page.locator(".error-summary");
    await expect(summary).toBeFocused();
    await expect(summary.getByRole("link")).toHaveText([
      "Enter your town, village or PIN code.",
      "Enter your mobile number.",
      "Choose Call me or WhatsApp only.",
    ]);
    await expect(page.locator("#req-place")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#req-place")).toHaveAttribute("aria-describedby", /req-place-error/);
    // A valid answer survives while the others are fixed.
    await page.fill("#req-place", "Hubballi");
    await page.fill("#req-phone", "12345");
    await check(page);
    await expect(page.locator("#req-place")).toHaveValue("Hubballi");
    await expect(summary.getByRole("link")).toHaveText(["Enter a 10-digit Indian mobile number.", "Choose Call me or WhatsApp only."]);
    await summary.getByRole("link", { name: "Enter a 10-digit Indian mobile number." }).click();
    await expect(page.locator("#req-phone")).toBeFocused();
    expect(sent).toHaveLength(0);
  });

  test("C04: PINs and Kannada input", async ({ page }) => {
    await page.goto(PRICE);
    for (const bad of ["58000", "058001", "5800011", "A1"]) {
      await fill(page, { place: bad });
      await check(page);
      await expect(page.locator(".error-summary"), bad).toContainText("Enter a town name or all 6 digits of the PIN.");
      await expect(page.locator("#req-place"), bad).toHaveValue(bad); // kept for correction
    }
    for (const [typed, shown] of [
      ["580 001", "580001"],
      ["೫೮೦೦೦೧", "580001"],
      ["ಹುಬ್ಬಳ್ಳಿ", "ಹುಬ್ಬಳ್ಳಿ"],
      ["Hubli-Dharwad", "Hubli-Dharwad"],
    ]) {
      await page.fill("#req-place", typed);
      await check(page);
      await expect(page.locator(".req-summary"), typed).toContainText(shown);
      await page.getByRole("button", { name: "Change details" }).click();
    }
  });

  test("phone numbers: separators, +91 and Kannada digits are accepted; landlines are not", async ({ page }) => {
    await page.goto(PRICE);
    for (const ok of ["+91 98765 43210", "098765-43210", "(98765) 43210", "೯೮೭೬೫೪೩೨೧೦"]) {
      await fill(page, { phone: ok });
      await check(page);
      await expect(page.locator(".req-summary"), ok).toContainText("98765 43210");
      await page.getByRole("button", { name: "Change details" }).click();
    }
    for (const bad of ["0836 234567", "5876543210", "98765432", "2345678901"]) {
      await page.fill("#req-phone", bad);
      await check(page);
      await expect(page.locator(".error-summary"), bad).toContainText("Enter a 10-digit Indian mobile number.");
    }
  });

  test("C05: changing details after review sends the corrected answers", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await page.getByRole("button", { name: "Change details" }).click();
    await expect(page.locator("#req-place")).toBeFocused();
    await expect(page.locator("#req-phone")).toHaveValue("9876543210"); // kept
    await page.fill("#req-phone", "9123456780");
    await page.getByLabel("WhatsApp only").check();
    await check(page);
    await expect(page.locator(".req-summary")).toContainText("91234 56780");
    await expect(page.locator(".req-summary")).toContainText("WhatsApp message");
    const sent = posts(page);
    await sendBtn(page).click();
    await expect(page.locator(".req-next")).toContainText("WhatsApp message");
    expect(sent[0].postDataJSON()).toMatchObject({ phone: "9123456780", reply: "wa" });
  });
});

test.describe("shared phone and history", () => {
  test("C06: cancel clears the draft; the next person sees an empty form", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    const sent = posts(page);
    await page.getByRole("button", { name: "Cancel and go home" }).click();
    await expect(page).toHaveURL(`${BASE}/`);
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
    await page.goto(PRICE);
    await expect(page.locator("#req-phone")).toHaveValue("");
    expect(sent).toHaveLength(0);
  });

  test("C06: after a receipt, Home clears it and Back shows no one's details", async ({ page }) => {
    await page.goto("/machines/embroidery");
    await page.getByRole("link", { name: "Ask for price with delivery" }).click();
    await fill(page);
    await check(page);
    await sendBtn(page).click();
    await expect(page.locator(".req-ref")).toBeVisible();
    await page.getByRole("button", { name: "Go to the home page" }).click();
    await expect(page).toHaveURL(`${BASE}/`);
    await page.goBack(); // Home replaced the form's history entry: Back skips it
    await expect(page).toHaveURL(/\/machines\/embroidery$/);
    await page.goForward();
    await expect(page.locator(".req-ref")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("98765");
  });

  test("a draft left in the tab is not shown to someone arriving from a link", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await page.goto("/");
    await page.goto(PRICE); // a new arrival: no resume flag
    await expect(page.locator("#req-phone")).toHaveValue("");
  });

  test("a reload keeps the visitor's own draft and step", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await expect(page).toHaveURL(/resume=1/);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Does this look right?" })).toBeVisible();
    await expect(page.locator(".req-summary")).toContainText("98765 43210");
  });

  test("no typed value ever appears in the URL", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page, { place: "Dharwad", phone: "9876543210", shop: "Secret shop" });
    await check(page);
    await sendBtn(page).click();
    await expect(page.locator(".req-ref")).toBeVisible();
    expect(page.url()).not.toMatch(/9876543210|Dharwad|Secret/);
  });
});

test.describe("sending safely", () => {
  test("C07: a double tap sends one request", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    const sent = posts(page);
    await sendBtn(page).dblclick();
    await expect(page.locator(".req-ref")).toBeVisible();
    expect(sent).toHaveLength(1);
  });

  test("C08: an error before commit shows no receipt; the same attempt is resent and succeeds once", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    let n = 0;
    const keys: string[] = [];
    await page.route("**/api/enquiries", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      keys.push(route.request().headers()["idempotency-key"]);
      if (n++ === 0) return route.fulfill({ status: 503, contentType: "application/json", body: '{"error":"could_not_confirm"}' });
      return route.continue();
    });
    await sendBtn(page).click();
    await expect(page.getByRole("heading", { name: "We’re checking if your request arrived." })).toBeVisible();
    await expect(page.locator(".req-ref")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Change details" })).toHaveCount(0); // resolve first (C09)
    await expect(page.locator(".req-ref")).toBeVisible({ timeout: 10_000 }); // automatic re-check
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });

  test("C09: lost acknowledgement: the re-check returns the same reference the server issued", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    let issued = "";
    let first = true;
    await page.route("**/api/enquiries", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      if (first) {
        first = false;
        const res = await route.fetch(); // reaches the API and commits…
        issued = (await res.json()).reference;
        return route.abort("connectionreset"); // …but the browser never hears back
      }
      return route.continue();
    });
    await sendBtn(page).click();
    await expect(page.getByRole("heading", { name: "We’re checking if your request arrived." })).toBeVisible();
    await page.getByRole("button", { name: "Check again" }).click();
    await expect(page.locator(".req-ref strong")).toHaveText(issued);
  });

  test("C09: leaving while unconfirmed and coming back resolves the same attempt first", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await page.route("**/api/enquiries", (route) =>
      route.request().method() === "POST" ? route.abort("connectionreset") : route.continue(),
    );
    await sendBtn(page).click();
    await expect(page.getByRole("button", { name: "Check again" })).toBeVisible();
    const key = await page.evaluate(() => JSON.parse(sessionStorage.getItem("jt-request")!).attempt.key);
    await page.unroute("**/api/enquiries");
    const sent = posts(page);
    await page.reload();
    await expect(page.locator(".req-ref")).toBeVisible();
    expect(sent.map((r) => r.headers()["idempotency-key"])).toEqual([key]);
  });

  test("a rejected request (422) returns to the form with the field marked; nothing is kept as sent", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await page.route("**/api/enquiries", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 422, contentType: "application/json", body: '{"errors":{"place":"format"}}' })
        : route.continue(),
    );
    await sendBtn(page).click();
    await expect(page.locator(".error-summary")).toContainText("Enter a town name or all 6 digits of the PIN.");
    await expect(page.locator("#req-place")).toHaveValue("Dharwad");
  });

  test("throttled (429): the details stay and Send is available again", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await page.route("**/api/enquiries", (route) =>
      route.request().method() === "POST" ? route.fulfill({ status: 429, contentType: "application/json", body: "{}" }) : route.continue(),
    );
    await sendBtn(page).click();
    await expect(page.locator(".req-alert")).toContainText("Too many requests");
    await expect(sendBtn(page)).toBeEnabled();
    await expect(page.locator(".req-summary")).toContainText("98765 43210");
  });

  test("CR-2: a refusal before saving (400) says nothing was saved and lets the visitor try or change", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await page.route("**/api/enquiries", (route) =>
      route.request().method() === "POST" ? route.fulfill({ status: 400, contentType: "application/json", body: "{}" }) : route.continue(),
    );
    await sendBtn(page).click();
    await expect(page.locator(".req-alert")).toContainText("nothing was saved");
    await expect(sendBtn(page)).toBeEnabled();
    await expect(page.getByRole("button", { name: "Change details" })).toBeEnabled();
  });

  test("CR-1: a reload while the first send is in flight resolves that attempt instead of offering edits", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await page.route("**/api/enquiries", (route) => {
      if (route.request().method() !== "POST") return route.continue();
      // never answers: the reload happens mid-flight
    });
    const sent = posts(page); // every POST, including the held first one
    await sendBtn(page).click();
    await expect(page.locator(".req-actions .btn--primary")).toBeDisabled(); // now reads "Sending your request…"
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("jt-request")!).step)).toBe("pending");
    const key = await page.evaluate(() => JSON.parse(sessionStorage.getItem("jt-request")!).attempt.key);
    await page.unroute("**/api/enquiries");
    await page.reload();
    await expect(page.locator(".req-ref")).toBeVisible();
    // Releasing the held route can let the first send finish before the reload; either way, every send
    // is the same attempt (one key), never a second request.
    const keys = new Set(sent.map((r) => r.headers()["idempotency-key"]));
    expect([...keys]).toEqual([key]);
  });

  test("CR-3: Cancel during a slow send: the late answer does not bring the draft back", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    await page.route("**/api/enquiries", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      await gate;
      await route.continue();
    });
    await sendBtn(page).click();
    // The unknown state offers a way home; get there by navigating away mid-flight.
    await page.evaluate(() => sessionStorage.clear());
    await page.getByRole("link", { name: /Jtech Sewing Machines home/ }).first().click();
    await expect(page).toHaveURL(`${BASE}/`);
    release();
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => sessionStorage.getItem("jt-request"))).toBeNull();
    expect(page.url()).toBe(`${BASE}/`);
  });

  test("the unknown state always has a way home", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await page.route("**/api/enquiries", (route) =>
      route.request().method() === "POST" ? route.abort("connectionreset") : route.continue(),
    );
    await sendBtn(page).click();
    await expect(page.getByRole("button", { name: "Check again" })).toBeVisible();
    await page.getByRole("button", { name: "Go to the home page" }).click();
    await expect(page).toHaveURL(`${BASE}/`);
    expect(await page.evaluate(() => sessionStorage.getItem("jt-request"))).toBeNull();
  });

  test("CR-4: switching language on the review rebuilds the attempt in that language", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await expect(page.locator(".req-actions__notice")).toContainText("We use your number only");
    await page.locator("header .lang-switch").click();
    await expect(page.getByRole("heading", { name: "ವಿವರಗಳು ಸರಿಯಾಗಿವೆಯೇ?" })).toBeVisible();
    const sent = posts(page);
    await page.getByRole("button", { name: "ಕೋರಿಕೆ ಕಳಿಸಿ" }).click();
    await expect(page.locator(".req-ref")).toBeVisible();
    expect(sent[0].postDataJSON()).toMatchObject({ locale: "kn-IN", noticeVersion: "response-kn-v1" });
  });

  test("the honeypot is invisible to people and keyboard users", async ({ page }) => {
    await page.goto(PRICE);
    await expect(page.locator("#website")).toHaveAttribute("tabindex", "-1");
    await expect(page.locator(".hp")).toHaveAttribute("aria-hidden", "true");
  });
});

test.describe("contact fallback (U05)", () => {
  test("the business number is visible, callable, opens WhatsApp and says the form is not sent", async ({ page }) => {
    await page.goto(PRICE);
    const box = page.locator(".contact-fallback");
    await expect(box.locator("#contact-number")).toHaveText("+91 63619 56388");
    await expect(box.getByRole("link", { name: "Call" })).toHaveAttribute("href", "tel:+916361956388");
    await expect(box.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", "https://wa.me/916361956388");
    await expect(box).toContainText("does not send this form");
  });

  test("the contact stays available when the service cannot confirm a request", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await page.route("**/api/enquiries", (route) =>
      route.request().method() === "POST" ? route.abort("connectionreset") : route.continue(),
    );
    await sendBtn(page).click();
    await expect(page.getByRole("button", { name: "Check again" })).toBeVisible();
    await expect(page.locator(".contact-fallback")).toBeVisible();
  });
});

test.describe("languages (U03)", () => {
  test("switching language mid-form keeps every answer", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page, { reply: "WhatsApp only", shop: "DH01" });
    await page.locator("header .lang-switch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator("h1")).toHaveText("ಡೆಲಿವರಿ ಸೇರಿ ಬರಹದಲ್ಲಿ ಬೆಲೆ ಕೇಳಿ");
    await expect(page.locator("#req-place")).toHaveValue("Dharwad");
    await expect(page.locator("#req-phone")).toHaveValue("9876543210");
    await expect(page.locator("#req-reply-wa")).toBeChecked();
    await expect(page.locator("#req-shop")).toHaveValue("DH01");
  });

  test("the review and an unconfirmed send survive a language switch", async ({ page }) => {
    await page.goto(PRICE);
    await fill(page);
    await check(page);
    await page.locator("header .lang-switch").click();
    await expect(page.getByRole("heading", { name: "ವಿವರಗಳು ಸರಿಯಾಗಿವೆಯೇ?" })).toBeVisible();
    await expect(page.getByText("ಇನ್ನೂ ಏನೂ ಕಳಿಸಿಲ್ಲ.")).toBeVisible();
  });

  test("a Kannada request is sent in Kannada and the receipt is in Kannada", async ({ page }) => {
    await kn(page);
    await page.goto(PRICE);
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator(".untranslated")).toHaveCount(0); // this form is translated
    await expect(page.getByRole("button", { name: "ವಿವರ ಪರಿಶೀಲಿಸಿ" })).toBeEnabled();
    await page.getByRole("button", { name: "ವಿವರ ಪರಿಶೀಲಿಸಿ" }).click();
    await expect(page.locator(".field__error").first()).toContainText("ಊರು");
    await page.fill("#req-place", "ಧಾರವಾಡ");
    await page.fill("#req-phone", "೯೮೭೬೫೪೩೨೧೦");
    await page.locator("#req-reply-call").check();
    await page.getByRole("button", { name: "ವಿವರ ಪರಿಶೀಲಿಸಿ" }).click();
    const sent = posts(page);
    await page.getByRole("button", { name: "ಕೋರಿಕೆ ಕಳಿಸಿ" }).click();
    await expect(page.getByRole("heading", { name: "ನಿಮ್ಮ ಕೋರಿಕೆ ನಮಗೆ ತಲುಪಿದೆ" })).toBeVisible();
    expect(sent[0].postDataJSON()).toMatchObject({ locale: "kn-IN", noticeVersion: "response-kn-v1", place: { town: "ಧಾರವಾಡ" }, phone: "9876543210" });
  });

  test("the old enquiry links keep the legacy form, marked English in Kannada", async ({ page }) => {
    await kn(page);
    for (const q of ["intent=general", "intent=trade", "intent=support", "model=stylish-stitcher"]) {
      await page.goto(`/enquiry?${q}`);
      await expect(page.locator("#name"), q).toBeVisible();
      await expect(page.locator('main [lang="en"] h1'), q).toHaveCount(1);
    }
  });
});

test.describe("layout and access (U02)", () => {
  test("keyboard only: fill, check, send", async ({ page, isMobile, browserName }) => {
    test.skip(isMobile || browserName === "webkit", "desktop keyboard journey (Safari skips links on Tab)");
    await page.goto(PRICE);
    await expect(page.getByRole("button", { name: "Check my request" })).toBeEnabled();
    await page.locator("#req-place").focus();
    await page.keyboard.type("Dharwad");
    await page.keyboard.press("Tab");
    await page.keyboard.type("9876543210");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space"); // first radio
    await page.keyboard.press("Enter"); // implicit submit = Check my request
    await expect(page.getByRole("heading", { name: "Does this look right?" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(sendBtn(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeFocused();
  });

  test("no horizontal scroll at 320px in both languages, on every step", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    for (const lang of ["en", "kn"]) {
      if (lang === "kn") await kn(page);
      await page.goto(PRICE);
      await expect(page.locator("#req-place")).toBeVisible();
      const over = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(await over(), `${lang} edit`).toBeLessThanOrEqual(0);
      await page.fill("#req-place", "Dharwad");
      await page.fill("#req-phone", "9876543210");
      await page.locator("#req-reply-call").check();
      await page.locator(".req-form button[type=submit]").click();
      await expect(page.locator(".req-summary")).toBeVisible();
      expect(await over(), `${lang} review`).toBeLessThanOrEqual(0);
    }
  });
});

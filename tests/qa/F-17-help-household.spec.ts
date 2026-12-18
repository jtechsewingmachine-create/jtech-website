import { test, expect, type Page, type Request } from "@playwright/test";

// F-17: household and owner-help routes. Acceptance IDs from the handoff's acceptance.csv:
// Q07 (traditional head vs set), Q08 (white machine), Q10 (no maker), Q12 (lessons), Q13 (repair),
// Q14 (design file), Q15 (help from a shop), U06 (old links). BASE (3100) is production-like (no shops);
// FX (3101) reads tests/fixtures/shops.json (synthetic shops only).
const BASE = "http://127.0.0.1:3100";
const FX = "http://127.0.0.1:3101";

const kn = (page: Page, url = BASE) => page.context().addCookies([{ name: "lang", value: "kn", url }]);

const posts = (page: Page) => {
  const seen: Request[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/api/enquiries")) seen.push(r);
  });
  return seen;
};

async function fillBasics(page: Page, note = "") {
  await expect(page.getByRole("button", { name: /Check my request|ವಿವರ ಪರಿಶೀಲಿಸಿ/ })).toBeEnabled();
  await page.fill("#req-place", "Dharwad");
  await page.fill("#req-phone", "9876543210");
  await page.locator("#req-reply-call").check();
  if (note) await page.fill("#req-note", note);
}
const check = (page: Page) => page.getByRole("button", { name: "Check my request" }).click();
const send = (page: Page) => page.getByRole("button", { name: "Send request" }).click();
const received = (page: Page) => expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();

test.describe("U06: old links", () => {
  test("the retired sample listings move to the traditional machine with a 301", async ({ request }) => {
    for (const old of ["/machines/demo-model-2", "/machines/demo-model-3"]) {
      const res = await request.get(old, { maxRedirects: 0 });
      expect(res.status(), old).toBe(301);
      expect(res.headers()["location"]).toBe("/machines/traditional");
    }
    expect((await request.get("/machines/demo-model-4", { maxRedirects: 0 })).status()).toBe(404);
  });

  test("support, its #contact anchor and the legacy enquiry links still land somewhere useful", async ({ page }) => {
    await page.goto("/support#contact");
    await expect(page.locator("#contact")).toBeFocused();
    await expect(page.locator("#contact")).toContainText("+91");
    await page.goto("/enquiry?intent=support");
    await expect(page.locator("h1")).toContainText("Contact"); // the legacy form keeps its intent (D-055)
    await page.goto("/enquiry?intent=trade");
    await expect(page.locator("h1")).toContainText("Contact");
  });

  test("the home page's sewing machine card opens the home sewing choice", async ({ page }) => {
    await page.goto("/");
    await page.locator(".machine-card--sew").first().click();
    await expect(page).toHaveURL(/\/machines\/home-sewing$/);
    await expect(page.locator("h1")).toHaveText("Jtech home sewing machines");
  });
});

test.describe("household machines", () => {
  test("Q07: head vs full set: the variant stays intact into the request; no price anywhere", async ({ page }) => {
    await page.goto("/machines/traditional");
    await expect(page.locator("h1")).toHaveText("Jtech traditional sewing machine");
    const set = page.locator("#variant-set");
    await expect(set).toContainText("Machine head, Jtech table and stand");
    await expect(page.locator("#variant-head")).toContainText("The machine head.");
    await expect(page.getByText("A motor, pedal, belt, accessories and installation are separate.")).toBeVisible();
    expect(await page.content()).not.toMatch(/₹|Rs\.?\s?\d|sample price/i);

    await set.getByRole("link", { name: /Ask Jtech about this/ }).click();
    await expect(page.locator("h1")).toHaveText("Ask about a home sewing machine");
    await expect(page.locator(".req-context")).toContainText("Traditional black machine · full set with table and stand");
    await fillBasics(page, "I need it for a tailoring shop.");
    const sent = posts(page);
    await check(page);
    await expect(page.locator(".req-summary")).toContainText("Home sewing machine question");
    await expect(page.locator(".req-summary")).toContainText("Traditional black machine · full set with table and stand");
    await expect(page.locator(".req-summary")).toContainText("I need it for a tailoring shop.");
    await send(page);
    await received(page);
    await expect(page.locator(".req-next")).toContainText("with what's included and a written total");
    expect(sent[0].postDataJSON()).toMatchObject({
      intent: "help",
      topic: "household",
      productId: "traditional",
      variant: "set",
      note: "I need it for a tailoring shop.",
      recipient: { type: "jtech" },
    });
  });

  test("Q07: the shop search keeps the chosen variant, and a shop's help link carries it with the town", async ({ page }) => {
    await page.goto(`${FX}/machines/traditional`);
    await page.locator("#variant-head").getByRole("link", { name: /Find a shop/ }).click();
    await expect(page).toHaveURL(/need=home&product=traditional&variant=head/);
    await expect(page.locator(".shops__for")).toHaveText("For: Traditional black machine · machine head only");
    await page.fill("#shop-place", "Hubballi");
    await page.getByRole("button", { name: "Check this area" }).click();
    await expect(page).toHaveURL(/product=traditional/);
    await expect(page).toHaveURL(/variant=head/);
    const card = page.locator(".shop-card", { hasText: "Fixture Sewing Stockist" });
    const help = card.getByRole("link", { name: /Ask about home machines/ });
    const href = (await help.getAttribute("href"))!;
    expect(href).toContain("intent=help");
    expect(href).toContain("topic=household");
    expect(href).toContain("product=traditional");
    expect(href).toContain("variant=head");
    expect(href).toContain("place=Hubballi");
    await help.click();
    await expect(page.locator("#req-place")).toHaveValue("Hubballi");
    await expect(page.locator(".req-context")).toContainText("Traditional black machine · machine head only");
  });

  test("Q08: the white machine from the home selector and from its own URL: same model, shop route, request keeps it", async ({ page }) => {
    await page.goto("/machines/home-sewing");
    await page.getByRole("link", { name: /Stylish Stitcher \(white\)/ }).click();
    await expect(page).toHaveURL(/\/machines\/stylish-stitcher$/);
    await expect(page.locator(".detail-top__actions").getByRole("link", { name: "Find a shop" })).toHaveAttribute("href", "/locations?need=home");
    await page.getByRole("link", { name: "Ask about this machine" }).click();
    await expect(page.locator(".req-context")).toContainText("Stylish Stitcher (white)");
    await fillBasics(page);
    const sent = posts(page);
    await check(page);
    await send(page);
    await received(page);
    expect(sent[0].postDataJSON()).toMatchObject({ intent: "help", topic: "household", productId: "stylish-stitcher" });
    expect(sent[0].postDataJSON().variant).toBeUndefined();
  });

  test("the machines list offers the traditional machine instead of the sample listings", async ({ page }) => {
    await page.goto("/machines");
    await expect(page.getByRole("link", { name: /Jtech traditional sewing machine/ })).toHaveAttribute("href", "/machines/traditional");
    await expect(page.locator("main")).not.toContainText("Demo model 2");
    await expect(page.locator("main")).not.toContainText("Demo model 3");
  });
});

test.describe("machine help", () => {
  test("Q12: 'I'm not sure' still gets general help without a serial; no guessed instructions", async ({ page }) => {
    await page.goto("/support");
    await expect(page.locator("h1")).toHaveText("Jtech sewing machine support and help");
    await page.getByRole("link", { name: "I'm not sure" }).click();
    await expect(page).toHaveURL(/model=unsure/);
    await expect(page.getByRole("link", { name: /I'm not sure/ })).toHaveAttribute("aria-current", "true");
    await expect(page.locator("#tasks")).toBeFocused();
    await expect(page.locator(".help-tasks")).toContainText("we don't post instructions here");
    await page.getByRole("link", { name: "Ask for help learning" }).click();
    await expect(page).toHaveURL(/intent=help&topic=lessons$/);
    await expect(page.locator(".req-context")).toContainText("Not sure which machine");
    await expect(page.locator("form")).not.toContainText(/serial/i); // no serial field; the hint says it isn't needed
    await expect(page.locator("label", { hasText: /serial/i })).toHaveCount(0);
    await fillBasics(page);
    const sent = posts(page);
    await check(page);
    await send(page);
    await received(page);
    const b = sent[0].postDataJSON();
    expect(b).toMatchObject({ intent: "help", topic: "lessons" });
    expect(b.productId).toBeUndefined();
  });

  test("Q13: a repair request is a service request: nothing is confirmed; the note is private to the request", async ({ page }) => {
    await page.goto("/support?model=traditional#tasks");
    await expect(page.locator(".help-tasks")).not.toContainText("Custom design file"); // not for a household machine
    await page.getByRole("link", { name: "Ask about a repair" }).click();
    await expect(page.locator(".request__lede")).toContainText("A repair, a visit, a fee or warranty cover is not confirmed");
    await expect(page.locator("#req-note-hint")).toContainText("You don't need a serial number or bill to ask.");
    await fillBasics(page, "The needle\nbreaks often.");
    const sent = posts(page);
    await check(page);
    await expect(page.locator(".req-summary")).toContainText("Repair or warranty question");
    await send(page);
    await received(page);
    await expect(page.locator(".req-next")).toContainText("No repair, visit, fee or warranty cover is confirmed yet.");
    expect(sent[0].postDataJSON()).toMatchObject({ intent: "help", topic: "repair", productId: "traditional", note: "The needle\nbreaks often." });
    expect(page.url()).not.toContain("needle"); // the note never goes into the address
  });

  test("Q14: a design file is a private estimate, separate from a garment order", async ({ page }) => {
    await page.goto("/support?model=embroidery#tasks");
    const card = page.locator(".help-tasks li", { hasText: "Custom design file" });
    await expect(card).toContainText("Scope, file format, price, rights, changes and a stitch test are agreed before any payment.");
    await expect(card.getByRole("link", { name: "Need embroidery done on fabric instead?" })).toHaveAttribute("href", "/embroidery-work");
    await card.getByRole("link", { name: "Ask for a design estimate" }).click();
    await expect(page.locator(".request__lede")).toContainText("not an order for embroidered fabric");
    await expect(page.locator("#req-note-hint")).toContainText("Don't attach or link artwork here.");
    await expect(page.locator('input[type="file"]')).toHaveCount(0);
    await fillBasics(page, "Peacock neckline, about 20 cm.");
    const sent = posts(page);
    await check(page);
    await send(page);
    await received(page);
    expect(sent[0].postDataJSON()).toMatchObject({ intent: "help", topic: "design", productId: "embroidery" });
  });

  test("a note over 300 characters is kept, counted and flagged, not cut", async ({ page }) => {
    await page.goto("/enquiry?intent=help&topic=other");
    await fillBasics(page, "x".repeat(305));
    await expect(page.locator(".field__count")).toHaveText("305/300");
    const sent = posts(page);
    await check(page);
    await expect(page.locator(".error-summary")).toContainText("Shorten this to 300 characters.");
    await expect(page.locator("#req-note")).toHaveAttribute("aria-invalid", "true");
    expect(await page.locator("#req-note").inputValue()).toHaveLength(305);
    expect(sent).toHaveLength(0);
  });

  test("help without a task asks what is needed; an unknown machine becomes 'not sure'", async ({ page }) => {
    await page.goto("/enquiry?intent=help&product=traditional");
    await expect(page.getByRole("heading", { name: "What do you need help with?" })).toBeVisible();
    const links = page.locator(".help-pick__list a");
    await expect(links).toHaveCount(4); // no design file for the traditional machine
    await expect(links.first()).toHaveAttribute("href", /topic=lessons&product=traditional/);
    await page.goto("/enquiry?intent=help&topic=repair&product=zzz&variant=set");
    await expect(page.locator(".req-context")).toContainText("Not sure which machine");
    await expect(page.locator(".req-context")).not.toContainText("full set");
  });

  test("a draft belongs to its task: a repair draft is not restored on the lessons page", async ({ page }) => {
    await page.goto("/enquiry?intent=help&topic=repair");
    await fillBasics(page, "Motor noise");
    await page.waitForURL(/resume=1/);
    await page.goto("/enquiry?intent=help&topic=lessons&resume=1");
    await expect(page.getByRole("button", { name: "Check my request" })).toBeEnabled();
    await expect(page.locator("#req-phone")).toHaveValue("");
    await expect(page.locator("#req-note")).toHaveValue("");
  });

  test("Kannada: machine help and a help request in Kannada", async ({ page }) => {
    await kn(page);
    await page.goto("/support");
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator("h1")).toHaveText("Jtech ಹೊಲಿಗೆ ಮಷಿನ್ ಸಪೋರ್ಟ್ ಮತ್ತು ಸಹಾಯ");
    await page.getByRole("link", { name: "ರಿಪೇರಿ ಬಗ್ಗೆ ಕೇಳಿ" }).click();
    await expect(page.locator("h1")).toHaveText("ರಿಪೇರಿ ಬಗ್ಗೆ ಕೇಳಿ");
    await fillBasics(page);
    const sent = posts(page);
    await page.getByRole("button", { name: "ವಿವರ ಪರಿಶೀಲಿಸಿ" }).click();
    await page.getByRole("button", { name: "ಕೋರಿಕೆ ಕಳಿಸಿ" }).click();
    await expect(page.locator(".req-ref")).toBeVisible();
    expect(sent[0].postDataJSON()).toMatchObject({ intent: "help", topic: "repair", locale: "kn-IN", noticeVersion: "response-kn-v1" });
  });
});

test.describe("help from a shop (fixtures)", () => {
  test.use({ baseURL: FX });

  test("Q15: a shop's repair action opens a Jtech repair request with the town; never a price request; nothing shared", async ({ page }) => {
    await page.goto("/locations?place=Dharwad&need=repair");
    await page.locator(".shop-card").getByRole("link", { name: /Ask about a repair/ }).first().click();
    await expect(page).toHaveURL(/intent=help&topic=repair&place=Dharwad/);
    await expect(page.locator(".req-context")).toContainText("Jtech directly");
    await expect(page.getByRole("group", { name: "Who should reply?" })).toHaveCount(0);
    await expect(page.locator("#req-place")).toHaveValue("Dharwad");
    await page.fill("#req-phone", "9876543210");
    await page.locator("#req-reply-call").check();
    const sent = posts(page);
    await check(page);
    await send(page);
    await received(page);
    const b = sent[0].postDataJSON();
    expect(b).toMatchObject({ intent: "help", topic: "repair", recipient: { type: "jtech" } });
    expect(b.shopShare).toBeUndefined();
  });

  test("a help need with no confirmed shop offers a Jtech help request for that task", async ({ page }) => {
    await page.goto("/locations?place=Gadag&need=supplies&product=stylish-stitcher");
    const direct = page.getByRole("link", { name: "Ask Jtech for help" }).first();
    const href = (await direct.getAttribute("href"))!;
    expect(href).toContain("topic=supply");
    expect(href).toContain("product=stylish-stitcher");
    expect(href).toContain("place=Gadag");
  });
});

test.describe("garment work", () => {
  test("Q10: no maker listed: says so, keeps the use case and the search, offers another place, no machine seller", async ({ page }) => {
    await page.goto("/embroidery-work");
    await page.getByLabel(/Extra shop orders/).check();
    await page.fill("#work-place", "Dharwad");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/for=orders/);
    await expect(page).toHaveURL(/place=Dharwad/);
    const results = page.locator(".shop-results");
    await expect(results.getByRole("heading", { name: "No embroiderers listed in Dharwad yet" })).toBeFocused();
    await expect(page.getByLabel(/Extra shop orders/)).toBeChecked();
    await expect(results).toContainText("Try another place or check back later.");
    await expect(results).not.toContainText("seller");
    await expect(results.locator('a[href*="/locations"], a[href*="intent=price"]')).toHaveCount(0);
    await expect(results.getByRole("link", { name: "Try another place" })).toHaveAttribute("href", "#work-place");
    await expect(page.getByRole("link", { name: "Ask about a design file" })).toHaveAttribute("href", "/support?model=embroidery#tasks");
  });

  test("keyboard: Try another place moves focus into the town field", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard");
    await page.goto("/embroidery-work?for=orders&place=Dharwad#work-results");
    await expect(page.locator("#work-results")).toBeFocused();
    await page.getByRole("link", { name: "Try another place" }).click();
    await expect(page.locator("#work-place")).toBeFocused();
  });

  test("an invalid place is explained at the field", async ({ page }) => {
    await page.goto("/embroidery-work?place=12");
    await expect(page.locator("#work-place-error")).toHaveText("Enter a town name or all 6 digits of the PIN.");
    await expect(page.locator(".shop-results")).toHaveCount(0);
  });
});

test.describe("layout", () => {
  for (const path of ["/machines/home-sewing", "/machines/traditional", "/support?model=embroidery", "/embroidery-work?place=Dharwad", "/enquiry?intent=help&topic=design&product=embroidery"]) {
    test(`320px, both languages, no horizontal scroll: ${path}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      for (const lang of ["en", "kn"]) {
        if (lang === "kn") await kn(page);
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${lang} ${path}`).toBeLessThanOrEqual(0);
        await expect(page.locator("h1")).toHaveCount(1);
      }
    });
  }
});

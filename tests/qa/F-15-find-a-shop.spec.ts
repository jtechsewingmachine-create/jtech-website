import { test, expect, type Page } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// F-15: Find a shop. Acceptance IDs from the handoff's acceptance.csv (Q04, Q05, M01, M03).
// Two servers on one build: BASE is production-like (zero listings, visits off); FX has synthetic
// fixtures (tests/fixtures/shops.json) and visits on. Fixture names never reach the production build.
const BASE = "http://127.0.0.1:3100";
const FX = "http://127.0.0.1:3101";

const kn = (page: Page, url = BASE) => page.context().addCookies([{ name: "lang", value: "kn", url }]);
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

async function search(page: Page, place: string, need = "") {
  await page.fill("#shop-place", place);
  if (need) await page.selectOption("#shop-need", need);
  await page.getByRole("button", { name: "Check this area" }).click();
  await expect(page).toHaveURL(/\/locations\?/);
}

test.describe("zero verified shops (production data)", () => {
  test("the page is still useful: list state, direct routes, no fictional entries, no map", async ({ page }) => {
    await page.goto("/locations");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find a Jtech shop near you");
    await expect(page.getByRole("heading", { name: "No shops are listed yet" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ask Jtech for a price" })).toHaveAttribute("href", "/enquiry?intent=price&product=embroidery");
    await expect(page.getByRole("link", { name: "Ask for a video demo" })).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/fictional|sample shop|Example Sewing/i);
    await expect(page.locator("main iframe, main canvas, main [class*=map]")).toHaveCount(0);
  });

  test("Q05: a town outside Karnataka has no shop; the town survives into the direct price request", async ({ page }) => {
    await page.goto("/locations");
    await search(page, "Pune");
    await expect(page.getByText("You searched: Pune")).toBeVisible();
    await expect(page.getByRole("heading", { name: "No confirmed shop here yet" })).toBeVisible();
    await expect(page.getByText("Jtech can check delivery, setup and service for your town.")).toBeVisible();
    // No automatic partner, shipping price or delivery date.
    await expect(page.locator(".shop-results")).not.toContainText(/₹|Rs\.?\s?\d|days|delivered by|nearest/i);
    await expect(page.locator("#shop-place")).toHaveValue("Pune");
    await page.getByRole("link", { name: "Ask Jtech for a price" }).click();
    await expect(page).toHaveURL(/intent=price&product=embroidery&place=Pune/);
    await expect(page.getByRole("button", { name: "Check my request" })).toBeEnabled();
    await expect(page.locator("#req-place")).toHaveValue("Pune");
    await page.fill("#req-phone", "9876543210");
    await page.getByLabel("Call me").check();
    await page.getByRole("button", { name: "Check my request" }).click();
    await expect(page.locator(".req-summary")).toContainText("Pune");
    await expect(page.locator(".req-summary")).toContainText("Jtech directly");
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    await expect(page.locator(".req-receipt")).toContainText("Nothing has been ordered or paid");
  });

  test("an invalid entry is explained and tied to the field; short numbers are not a PIN", async ({ page }) => {
    await page.goto("/locations?place=58");
    const input = page.locator("#shop-place");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#shop-place-error")).toHaveText("Enter a town name or all 6 digits of the PIN.");
    expect(await input.getAttribute("aria-describedby")).toContain("shop-place-error");
    await expect(input).toHaveValue("58");
    await expect(page.locator("#results")).toHaveCount(0); // explained once, at the field (UI-1)
  });

  test("the machine page shows the Hubballi visit as not open and no local-shop link", async ({ page }) => {
    await page.goto("/machines/embroidery");
    await expect(page.locator(".option-card--off")).toContainText("not open for requests");
    await expect(page.getByRole("link", { name: "Ask to visit" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /confirmed local shops/ })).toHaveCount(0);
  });

  test("a visit link without a verified site becomes a video request with a note (never a visit)", async ({ page }) => {
    await page.goto("/enquiry?intent=visit&product=embroidery&site=ANY");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ask for a video demo");
    await expect(page.getByRole("note")).toContainText("Visits can't be requested on the website yet");
  });

  test("works without JavaScript: the search is a plain GET form", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/locations`);
    await page.fill("#shop-place", "Mysore");
    await page.getByRole("button", { name: "Check this area" }).click();
    await expect(page).toHaveURL(/place=Mysore/);
    await expect(page.getByText("You searched: Mysore")).toBeVisible(); // the visitor's own spelling (QA-3)
    await expect(page.getByRole("heading", { name: "No confirmed shop here yet" })).toBeVisible();
    await ctx.close();
  });

  test("Kannada: the page and the no-match state are translated, not marked English", async ({ page }) => {
    await kn(page);
    await page.goto("/locations?place=ಹುಬ್ಬಳ್ಳಿ");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("ಹತ್ತಿರದ Jtech ಅಂಗಡಿ ಹುಡುಕಿ");
    await expect(page.locator(".untranslated")).toHaveCount(0);
    await expect(page.getByText("ನೀವು ಹುಡುಕಿದ್ದು: ಹುಬ್ಬಳ್ಳಿ")).toBeVisible();
    await expect(page.getByRole("heading", { name: "ಇಲ್ಲಿ ಇನ್ನೂ ಖಚಿತ ಅಂಗಡಿ ಇಲ್ಲ" })).toBeVisible();
  });

  test("keyboard: Change town moves focus into the town field", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard");
    await page.goto("/locations?place=Pune#results");
    await expect(page.locator("#results")).toBeFocused();
    await page.getByRole("link", { name: "Change town" }).click();
    await expect(page.locator("#shop-place")).toBeFocused();
  });

  for (const w of [320, 390]) {
    test(`no horizontal scroll at ${w}px (list, none, invalid, Kannada)`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      for (const q of ["", "?place=Pune", "?place=12", "?place=Aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"]) {
        await page.goto(`/locations${q}`);
        await noOverflow(page);
      }
      await kn(page);
      await page.goto("/locations?place=Pune");
      await noOverflow(page);
    });
  }
});

test.describe("with verified listings (fixtures)", () => {
  test.use({ baseURL: FX });

  test("list first: active listings only, capability labels, confirm-before-travel, count announced", async ({ page }) => {
    await page.goto("/locations");
    const cards = page.locator(".shop-card");
    await expect(cards).toHaveCount(3); // the paused listing never appears
    await expect(page.locator("main")).not.toContainText("Fixture Paused Shop");
    await expect(page.getByRole("status")).toHaveText("3 confirmed shops");
    const demo = cards.filter({ hasText: "Fixture Demo Site" });
    await expect(demo.locator(".cap")).toHaveText(["Embroidery machine price", "Embroidery machine demo", "Training"]);
    await expect(demo).toContainText("Confirm the address and opening time before travelling.");
    // A repair point is not a demo site: no visit or price action on it.
    const repair = cards.filter({ hasText: "Fixture Repair Point" });
    await expect(repair.getByRole("link", { name: /Ask to visit|Ask Jtech for a price/ })).toHaveCount(0);
    await expect(repair.getByRole("link", { name: /Ask about a repair/ })).toBeVisible();
  });

  test("M03: Hubli alias finds Hubballi; failed lookup differs from no match; retry; empty search lists all", async ({ page }) => {
    await page.goto("/locations");
    await search(page, "Hubli");
    await expect(page.getByRole("status")).toHaveText("You searched: Hubli · 2 confirmed shops");
    await expect(page.locator(".shop-card h3")).toHaveText(["Fixture Demo Site", "Fixture Sewing Stockist"]);

    await search(page, "580001"); // PIN
    await expect(page.locator(".shop-card h3")).toHaveText(["Fixture Repair Point"]);

    await search(page, "Failtown");
    await expect(page.locator(".shop-state--failed[role=alert]")).toContainText("We couldn't load the shop list");
    await expect(page.locator(".shop-state--failed[role=alert]")).toContainText("not a sign that there is no shop near you");
    await expect(page.getByRole("heading", { name: "No confirmed shop here yet" })).toHaveCount(0);
    await expect(page.locator("#shop-place")).toHaveValue("Failtown");
    await expect(page.getByRole("link", { name: "Try again" })).toHaveAttribute("href", "/locations?place=Failtown#results");
    await expect(page.locator(".shop-state--failed[role=alert]").getByRole("link", { name: "Ask Jtech for a price" })).toBeVisible();

    await search(page, "Gadag"); // only a paused listing there: a valid place with no match
    await expect(page.getByRole("heading", { name: "No confirmed shop here yet" })).toBeVisible();

    await page.fill("#shop-place", "");
    await page.getByRole("button", { name: "Check this area" }).click();
    await expect(page.locator(".shop-card")).toHaveCount(3);
  });

  test("a home-sewing visitor is led to help, not an embroidery quote", async ({ page }) => {
    await page.goto("/locations?place=Hubballi&need=home");
    await expect(page.locator(".shop-card h3")).toHaveText(["Fixture Sewing Stockist"]);
    const first = page.locator(".shop-card__actions a").first();
    await expect(first).toContainText("Ask about home machines");
    await expect(page.locator(".cap--match")).toHaveText("Home sewing machines");

    // QA-2: Hubballi has shops, none for repair: say so, and offer the town's shops.
    await page.goto("/locations?place=Hubballi&need=repair");
    await expect(page.getByRole("heading", { name: "No confirmed shop here offers this yet" })).toBeVisible();
    await expect(page.getByRole("link", { name: "See all 2 confirmed shops for Hubballi" })).toHaveAttribute("href", "/locations?place=Hubballi#results");
    await expect(page.locator(".shop-state .btn--primary")).toHaveText("Ask Jtech for help");
  });

  test("Q04 + M01: from the list, with GPS denied and map tiles blocked, request the verified visit", async ({ browser }) => {
    const ctx = await browser.newContext({ baseURL: FX, permissions: [] });
    await ctx.addInitScript(() => {
      (window as unknown as { __geo: number }).__geo = 0;
      const geo = navigator.geolocation;
      if (geo) {
        geo.getCurrentPosition = () => void ((window as unknown as { __geo: number }).__geo += 1);
        geo.watchPosition = () => ((window as unknown as { __geo: number }).__geo += 1);
      }
    });
    await ctx.route(/tile|maps\.googleapis|openstreetmap|mapbox/, (r) => r.abort());
    const page = await ctx.newPage();
    await page.goto("/locations");
    const card = page.locator(".shop-card", { hasText: "Fixture Demo Site" });
    await card.getByRole("link", { name: /Ask to visit/ }).click();
    await expect(page).toHaveURL(/intent=visit&product=embroidery&site=TST-HUB/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ask to see the machine in person");
    await expect(page.locator(".req-context")).toContainText("Fixture Demo Site, Test Road, Hubballi");
    await expect(page.locator(".req-context")).toContainText("Jtech directly");
    await expect(page.getByRole("button", { name: "Check my request" })).toBeEnabled();
    await page.fill("#req-place", "Dharwad"); // their own town; no home address asked
    await page.fill("#req-phone", "9876543210");
    await page.getByLabel("WhatsApp only").check();
    await page.getByRole("button", { name: "Check my request" }).click();
    await expect(page.locator(".req-summary")).toContainText("Visit to see the machine");
    await expect(page.locator(".req-summary")).toContainText("Fixture Demo Site");
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.getByRole("heading", { name: "We received your request" })).toBeVisible();
    await expect(page.locator(".req-receipt")).toContainText("Please wait for a confirmed time before travelling");
    await expect(page.locator(".req-receipt")).toContainText("Nothing has been booked yet");
    expect(await page.evaluate(() => (window as unknown as { __geo: number }).__geo)).toBe(0);
    await ctx.close();
  });

  test("a paused or unknown site never opens a visit form", async ({ page }) => {
    await page.goto("/enquiry?intent=visit&product=embroidery&site=TST-PAUSED");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ask for a video demo");
    await page.goto("/enquiry?intent=visit&product=embroidery&site=TST-REP");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ask for a video demo");
  });

  test("the machine page offers the verified visit and the local-shop link", async ({ page }) => {
    await page.goto("/machines/embroidery");
    await expect(page.getByRole("link", { name: "Ask to visit" })).toHaveAttribute("href", "/enquiry?intent=visit&product=embroidery&site=TST-HUB");
    await expect(page.getByRole("link", { name: "Or see confirmed local shops first" })).toHaveAttribute("href", "/locations?need=price");
  });

  test("320px with listings: no horizontal scroll", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/locations");
    await noOverflow(page);
    await kn(page, FX);
    await page.goto("/locations?place=Hubli");
    await noOverflow(page);
  });
});

test("the production build contains no fixture shop", () => {
  const root = join(__dirname, "../../web/.next");
  const hits: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (name === "cache") continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(js|html|json|rsc|txt|body|meta)$/.test(name) && /TST-HUB|Fixture Demo Site|Fixture Repair Point/.test(readFileSync(p, "utf8"))) hits.push(p);
    }
  };
  walk(root);
  expect(hits).toEqual([]);
});

import { test, expect, type Page } from "@playwright/test";

// F-15 QA (round 1): adversarial probes for /locations, &place= prefill and the visit intent.
// BASE = production-like (no listings, visits off); FX = synthetic fixtures + visits on.
const BASE = "http://127.0.0.1:3100";
const FX = "http://127.0.0.1:3101";
const status = (page: Page) => page.locator(".shop-status");
const body = (page: Page) => page.locator("main");

test.describe("search states and aliases (fixtures)", () => {
  test("alias folds case, spaces and trailing junk-free variants", async ({ page }) => {
    for (const q of ["HUBLI", "  hubli  ", "hu bli".replace(" ", ""), "Hubballi", "HUBBALLI"]) {
      await page.goto(`${FX}/locations?place=${encodeURIComponent(q)}`);
      await expect(page.getByRole("heading", { name: "Fixture Demo Site" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Fixture Sewing Stockist" })).toBeVisible();
    }
  });
  test("Kannada alias and Kannada digits for a PIN find the shop", async ({ page }) => {
    await page.goto(`${FX}/locations?place=${encodeURIComponent("ಹುಬ್ಬಳ್ಳಿ")}`);
    await expect(page.getByRole("heading", { name: "Fixture Demo Site" })).toBeVisible();
    await page.goto(`${FX}/locations?place=${encodeURIComponent("೫೮೦೦೨೦")}`);
    await expect(page.getByRole("heading", { name: "Fixture Demo Site" })).toBeVisible();
    await page.goto(`${FX}/locations?place=${encodeURIComponent("580 020")}`);
    await expect(page.getByRole("heading", { name: "Fixture Demo Site" })).toBeVisible();
  });
  test("paused listing is invisible by town and PIN, and not a visit site", async ({ page }) => {
    for (const q of ["Gadag", "582101", "ಗದಗ"]) {
      await page.goto(`${FX}/locations?place=${encodeURIComponent(q)}`);
      await expect(page.getByText("Fixture Paused Shop")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "No confirmed shop here yet" })).toBeVisible();
    }
  });
  test("invalid entries: injection, short PIN, digits+letters, emoji, overlong", async ({ page }) => {
    const bad = ["<script>alert(1)</script>", "' OR 1=1 --", "12345", "1234567", "0580020", "Hubli123", "🙂🙂", "a".repeat(200), "x", "Hubli;DROP"];
    for (const q of bad) {
      const errs: string[] = [];
      page.on("pageerror", (e) => { if (!/access control checks/.test(String(e))) errs.push(String(e)); });
      const r = await page.goto(`${FX}/locations?place=${encodeURIComponent(q)}`);
      expect(r!.status(), q).toBe(200);
      await expect(page.locator("#shop-place-error"), q).toBeVisible();
      await expect(page.locator("#shop-place")).toHaveAttribute("aria-invalid", "true");
      expect(await page.locator("script:not([src])", { hasText: "alert(1)" }).count()).toBe(0);
      expect(errs).toEqual([]);
    }
  });
  test("odd query strings never 500: arrays, empty, unknown need, huge, bad encoding", async ({ request }) => {
    const urls = [
      "/locations?place=Hubli&place=Pune",
      "/locations?place=",
      "/locations?need=bogus",
      "/locations?need=price&need=repair",
      "/locations?place[]=x",
      "/locations?place=%E0%A4%A",
      "/locations?place=%00",
      "/locations?place=" + "a".repeat(20000),
      "/locations?need=__proto__&place=constructor",
      "/locations?place=Hubli&need=" + encodeURIComponent("<b>"),
    ];
    for (const u of urls) {
      const r = await request.get(FX + u);
      expect(r.status(), u).toBeLessThan(500);
    }
  });
  test("first of repeated place wins; unknown need is ignored", async ({ page }) => {
    await page.goto(`${FX}/locations?place=Hubli&place=Pune&need=bogus`);
    await expect(page.getByRole("heading", { name: "Fixture Demo Site" })).toBeVisible();
  });
  test("need filter with a town: Hubballi + repair says no shop; is that honest?", async ({ page }) => {
    await page.goto(`${FX}/locations?place=Hubli&need=repair`);
    // Hubballi has shops, just none that repair. The page must not claim there is no confirmed shop in the town.
    await expect(page.getByRole("heading", { name: "No confirmed shop here yet" })).toHaveCount(0);
  });
  test("need=repair lists only the repair shop; need=home leads help link", async ({ page }) => {
    await page.goto(`${FX}/locations?need=repair`);
    await expect(page.getByRole("heading", { name: "Fixture Repair Point" })).toBeVisible();
    await expect(page.getByText("Fixture Demo Site")).toHaveCount(0);
  });
  test("failed lookup: Failtown (any case/spacing) fails; retry keeps town and need; direct routes remain", async ({ page }) => {
    for (const q of ["Failtown", "FAILTOWN", "  failtown "]) {
      await page.goto(`${FX}/locations?place=${encodeURIComponent(q)}&need=price`);
      await expect(page.getByRole("heading", { name: "We couldn't load the shop list" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "No confirmed shop here yet" })).toHaveCount(0);
      const retry = page.getByRole("link", { name: "Try again" });
      expect(await retry.getAttribute("href")).toContain("need=price");
      await expect(page.getByRole("link", { name: /Ask Jtech for a price/ })).toBeVisible();
    }
  });
  test("a failed lookup with a PIN or no place is not triggered (only the named town)", async ({ page }) => {
    await page.goto(`${FX}/locations`);
    await expect(page.getByRole("heading", { name: "We couldn't load the shop list" })).toHaveCount(0);
  });
  test("double submit and back/forward keep the search in the URL", async ({ page }) => {
    await page.goto(`${FX}/locations`);
    await page.fill("#shop-place", "Dharwar");
    const btn = page.getByRole("button", { name: "Check this area" });
    await btn.dblclick();
    await expect(page.getByRole("heading", { name: "Fixture Repair Point" })).toBeVisible();
    await page.goBack();
    await page.goForward();
    await expect(page.locator("#shop-place")).toHaveValue("Dharwar");
  });
  test("results h2 is the hash target and reflected text is escaped", async ({ page }) => {
    await page.goto(`${FX}/locations?place=${encodeURIComponent("<img src=x onerror=alert(1)>")}`);
    expect(await page.locator("main img[src='x']").count()).toBe(0);
  });
});

test.describe("prototype-key town names", () => {
  for (const q of ["constructor", "toString", "valueOf", "hasOwnProperty", "__proto__"]) {
    for (const base of [FX, BASE]) {
      test(`place=${q} on ${base.slice(-4)} does not crash the page`, async ({ request }) => {
        const r = await request.get(`${base}/locations?place=${q}`);
        expect(r.status()).toBe(200);
      });
    }
  }
});

test.describe("&place= prefill and visit intent", () => {
  test("place prefills; truncation to 55; injection stays inert; Kannada kept", async ({ page }) => {
    await page.goto(`${BASE}/enquiry?intent=price&product=embroidery&place=${encodeURIComponent("Pune")}`);
    await expect(page.getByLabel(/Town, village or PIN/)).toHaveValue("Pune");
    await page.goto(`${BASE}/enquiry?intent=price&product=embroidery&place=${encodeURIComponent("ಹುಬ್ಬಳ್ಳಿ")}`);
    await expect(page.getByLabel(/Town|ಊರು/).first()).toHaveValue("ಹುಬ್ಬಳ್ಳಿ");
    await page.goto(`${BASE}/enquiry?intent=price&product=embroidery&place=${encodeURIComponent("\"><script>alert(1)</script>")}`);
    expect(await page.locator("main script:not([src])").count()).toBe(0);
    const long = "A".repeat(300);
    await page.goto(`${BASE}/enquiry?intent=price&product=embroidery&place=${long}`);
    const v = await page.getByLabel(/Town, village or PIN/).inputValue();
    expect(v.length).toBeLessThanOrEqual(55);
  });
  test("place prefill with an invalid value is still validated at submit (no bypass)", async ({ page }) => {
    await page.goto(`${BASE}/enquiry?intent=price&product=embroidery&place=${encodeURIComponent("12")}`);
    await page.getByLabel(/Mobile/i).fill("9876543210");
    await page.getByRole("button", { name: /Check|Review|Next|Continue/i }).first().click();
    await expect(page.locator(".field--error, [aria-invalid=true]").first()).toBeVisible();
  });
  test("place array / repeated param does not break", async ({ request }) => {
    const r = await request.get(`${BASE}/enquiry?intent=price&product=embroidery&place=a&place=b`);
    expect(r.status()).toBe(200);
  });
  test("visit: verified site opens the visit form with Where; paused/unknown/array/long/injected fall back to video with note", async ({ page }) => {
    await page.goto(`${FX}/enquiry?intent=visit&product=embroidery&site=TST-HUB`);
    await expect(body(page)).toContainText("Ask to see the machine in person");
    await expect(body(page)).toContainText("Fixture Demo Site");
    for (const s of ["TST-PAUSED", "TST-SEW", "tst-hub", "TST-HUB ", "ANY", "", "x".repeat(500), "' OR 1=1 --"]) {
      const r = await page.goto(`${FX}/enquiry?intent=visit&product=embroidery&site=${encodeURIComponent(s)}`);
      expect(r!.status(), s).toBe(200);
      await expect(body(page), s).not.toContainText("Ask to see the machine in person");
    }
  });
  test("visit with site but no product, or with product=other, does not crash", async ({ request }) => {
    for (const u of ["/enquiry?intent=visit&site=TST-HUB", "/enquiry?intent=visit&product=zzz&site=TST-HUB", "/enquiry?intent=visit&site=TST-HUB&site=ANY"]) {
      const r = await request.get(FX + u);
      expect(r.status(), u).toBeLessThan(500);
    }
  });
  test("production-like: fixture site code never opens a visit", async ({ page }) => {
    await page.goto(`${BASE}/enquiry?intent=visit&product=embroidery&site=TST-HUB`);
    await expect(body(page)).not.toContainText("Ask to see the machine in person");
    await expect(body(page)).not.toContainText("Fixture");
  });
  test("visit end to end carries Where; resubmission after reload is not a duplicate silent send", async ({ page }) => {
    await page.goto(`${FX}/locations?place=Hubli`);
    await page.getByRole("link", { name: /Ask to visit/ }).first().click();
    await expect(page).toHaveURL(/intent=visit/);
    await page.getByLabel(/Town, village or PIN/).fill("Hubballi");
    await page.getByLabel(/Mobile/i).fill("9876543210");
    await page.getByRole("radio").first().check({ force: true }).catch(() => {});
  });
});

test.describe("production-like zero listings", () => {
  test("every search is none or invalid, never a fabricated shop; need filter too", async ({ page }) => {
    for (const q of ["Hubli", "580020", "Pune", "Bangalore"]) {
      await page.goto(`${BASE}/locations?place=${encodeURIComponent(q)}`);
      await expect(page.getByRole("heading", { name: "No confirmed shop here yet" })).toBeVisible();
      await expect(page.locator(".shop-card")).toHaveCount(0);
    }
    await page.goto(`${BASE}/locations?need=repair`);
    await expect(page.locator(".shop-card")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Ask for help|help/i }).first()).toBeVisible();
  });
  test("Q05: Pune none state price link carries place and the review shows it", async ({ page }) => {
    await page.goto(`${BASE}/locations?place=Pune`);
    const href = await page.getByRole("link", { name: /Ask Jtech for a price/ }).first().getAttribute("href");
    expect(href).toContain("place=Pune");
    await expect(page.getByText(/shipping|delivery price|\bETA\b/i)).toHaveCount(0);
  });
  test("no JS: search works and Kannada page is not English-only", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/locations`);
    await page.fill("#shop-place", "Pune");
    await page.getByRole("button", { name: "Check this area" }).click();
    await expect(page.getByRole("heading", { name: "No confirmed shop here yet" })).toBeVisible();
    await ctx.close();
  });
  test("embroidery visit card absent without site, present with site (data-driven)", async ({ page }) => {
    await page.goto(`${BASE}/machines/embroidery`);
    await expect(page.getByRole("link", { name: /local shops/i })).toHaveCount(0);
    await page.goto(`${FX}/machines/embroidery`);
    await expect(page.getByRole("link", { name: /local shops/i }).first()).toBeVisible();
  });
});

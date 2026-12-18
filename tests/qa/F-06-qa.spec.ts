import { test, expect } from "@playwright/test";

test("support/locations return 200 with one h1 and no horizontal overflow", async ({ page }) => {
  for (const p of ["/support", "/locations"]) {
    const r = await page.goto(p);
    expect(r?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, p).toBeLessThanOrEqual(0);
  }
});

test("support is noindex-consistent and absent from sitemap if noindex; locations absent from sitemap", async ({ request }) => {
  const sm = await (await request.get("/sitemap.xml")).text();
  expect(sm).not.toContain("/locations");
  for (const p of ["/support", "/locations"]) {
    const html = await (await request.get(p)).text();
    const noindex = /<meta name="robots" content="[^"]*noindex/.test(html);
    if (noindex) expect(sm).not.toContain(p);
    if (p === "/locations") expect(noindex).toBe(true);
  }
});

test("no invented contact details, addresses or warranty durations", async ({ page }) => {
  for (const p of ["/support", "/locations"]) {
    await page.goto(p);
    // F-17: /support#contact shows the owner-given business number (D-052, site.config); nothing else phone-like.
    const t = ((await page.locator("main").innerText()) || "").replace(/\+91 63619 56388|916361956388|\+916361956388/g, "");
    expect(t, p).not.toMatch(/\+?\d[\d\s-]{8,}\d/); // phone-like
    expect(t, p).not.toMatch(/[\w.]+@[\w.]+\.\w+/);
    expect(t, p).not.toMatch(/\b(km|miles|open now|24\/7|authorised service centre)\b/i);
    expect(t, p).not.toMatch(/lorem|TODO/i);
  }
});

// F-17: Machine help tasks open v2 help requests with the task (and machine) kept; trade stays on the legacy form.
test("every help task opens a request for that task; trade keeps the legacy trade form", async ({ page }) => {
  const expected: Record<string, string> = {
    "Ask for help learning": "lessons",
    "Ask about a repair": "repair",
    "Ask about supplies": "supply",
    "Ask for a design estimate": "design",
    "Ask Jtech": "other",
  };
  for (const [name, topic] of Object.entries(expected)) {
    await page.goto("/support");
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`intent=help&topic=${topic}$`));
    await expect(page.getByRole("button", { name: "Check my request" })).toBeVisible();
  }
  await page.goto("/support");
  await page.getByRole("link", { name: "Send a trade enquiry" }).click();
  await expect(page.getByLabel(/What would you like help with/)).toHaveValue("trade");
});

test("support -> find a shop and the machine pages", async ({ page }) => {
  await page.goto("/support");
  await page.getByRole("link", { name: "Home sewing machines" }).click();
  await expect(page).toHaveURL(/\/machines\/home-sewing$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Jtech home sewing machines");
});

test("#contact direct load: visible below sticky header and focusable", async ({ page }) => {
  await page.goto("/support#contact");
  const box = await page.locator("#contact").boundingBox();
  const header = await page.locator("header").first().boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0) - 1);
  await page.locator("#contact").focus();
  await expect(page.locator("#contact")).toBeFocused();
});

test("link text is distinguishable for screen readers (no duplicate accessible names)", async ({ page }) => {
  for (const p of ["/support", "/locations"]) {
    await page.goto(p);
    const names = await page.locator("main a").evaluateAll((as) => as.map((a) => (a.textContent || "").trim().replace(/\s+/g, " ")));
    const links = names.filter((n) => /Contact about this|Ask about service/.test(n));
    expect(new Set(links).size, p).toBe(links.length);
  }
});

test("hostile query strings on enquiry link targets do not break pages", async ({ page }) => {
  const r = await page.goto("/support?x=<script>alert(1)</script>");
  expect(r?.status()).toBe(200);
  await expect(page.locator("main script")).toHaveCount(0);
  const r2 = await page.goto("/locations/../support");
  expect(r2?.status()).toBeLessThan(500);
  const r3 = await page.goto("/locations/extra");
  expect(r3?.status()).toBe(404);
});

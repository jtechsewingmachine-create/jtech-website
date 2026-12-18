import { test, expect } from "@playwright/test";

// F-17: Machine help: a machine picker with "I'm not sure", then tasks that each open a v2 help request.
test("support: machine picker and five tasks, each to a help request", async ({ page }) => {
  await page.goto("/support");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator(".model-chip")).toHaveCount(4);
  const links = page.locator(".help-tasks .link-arrow");
  await expect(links).toHaveCount(5);
  for (const l of await links.all()) await expect(l).toHaveAttribute("href", /^\/enquiry\?intent=help&topic=(lessons|repair|supply|design|other)$/);
});

test("support: unverified terms say awaiting confirmation; no invented warranty", async ({ page }) => {
  await page.goto("/support");
  await expect(page.locator(".facts dd.pending")).toHaveCount(4);
  await expect(page.locator("main")).not.toContainText(/\d+\s*(year|month)s?\s*warranty/i);
});

test("footer Contact lands on the support contact block", async ({ page }) => {
  await page.goto("/");
  await page.locator("footer").getByRole("link", { name: "Contact" }).click();
  await expect(page).toHaveURL(/\/support#contact$/);
  await expect(page.locator("#contact")).toBeInViewport();
});

// F-15 (D-047): the fictional example locations are gone; /locations is tested in F-15-find-a-shop.spec.ts.
test("locations: no fictional example remains and the page offers a direct route", async ({ page }) => {
  await page.goto("/locations");
  await expect(page.locator("main")).not.toContainText(/fictional|Example Sewing Centre|Example Repair Point/i);
  await expect(page.getByRole("heading", { name: "No shops are listed yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ask Jtech for a price" })).toBeVisible();
});

test("locations page is noindex until verified shops exist", async ({ request }) => {
  const html = await (await request.get("/locations")).text();
  expect(html).toMatch(/<meta name="robots" content="noindex/);
});

test("an old support link keeps its intent on the legacy form", async ({ page }) => {
  await page.goto("/enquiry?intent=support");
  await expect(page.getByLabel(/What would you like help with/)).toHaveValue("support");
});

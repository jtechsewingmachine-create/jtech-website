import { test, expect } from "@playwright/test";

const SLUGS = ["stylish-stitcher", "demo-model-2", "demo-model-3"];

test("machines listing shows three demo cards linking to detail pages", async ({ page }) => {
  await page.goto("/machines");
  await expect(page.locator("h1")).toHaveCount(1);
  const links = page.getByRole("link", { name: /View machine details/ });
  await expect(links).toHaveCount(3);
  for (const [i, slug] of SLUGS.entries()) {
    await expect(links.nth(i)).toHaveAttribute("href", `/machines/${slug}`);
  }
  await expect(page.getByText("Demo", { exact: true })).toHaveCount(3);
});

test("mock prices are always labelled and unknowns say awaiting", async ({ page }) => {
  await page.goto("/machines");
  const priceLines = page.locator(".product-card__facts li", { hasText: "₹" });
  for (const line of await priceLines.all()) await expect(line).toContainText("not a real offer");
  await expect(page.getByText("Price: awaiting confirmation")).toHaveCount(2);
  await expect(page.getByText("Currently unavailable")).toHaveCount(1);
});

test("listing and home content is in server HTML (no JS)", async ({ request }) => {
  for (const [path, texts] of [
    ["/machines", ["Before choosing a machine", "Stylish Stitcher", "Jtech embroidery machine"]],
    ["/", ["What do you need?", "Embroidery machine", "Sewing machine", "Not sure which machine?"]],
  ] as const) {
    const html = await (await request.get(path)).text();
    for (const text of texts) expect(html, path).toContain(text);
  }
});

// F-12: the home's one photo is the sewing-machine card image; the demo video left the home (D-048).
test("home photo is eager and prioritised; the home has no video", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator(".machine-card--sew img");
  await expect(hero).not.toHaveAttribute("loading", "lazy");
  await expect(page.locator("video")).toHaveCount(0);
});

test("home has one h1 and no horizontal scroll", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

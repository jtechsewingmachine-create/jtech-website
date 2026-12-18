import { test, expect } from "@playwright/test";

// F-17: the two sample traditional listings are retired (301 to /machines/traditional); one demo card is left.
test("machines listing shows the demo card and the traditional machine", async ({ page }) => {
  await page.goto("/machines");
  await expect(page.locator("h1")).toHaveCount(1);
  const links = page.getByRole("link", { name: /View machine details/ });
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveAttribute("href", "/machines/stylish-stitcher");
  await expect(page.getByText("Demo", { exact: true })).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Jtech traditional sewing machine/ })).toHaveAttribute("href", "/machines/traditional");
});

test("no mock prices remain; unknowns say awaiting", async ({ page }) => {
  await page.goto("/machines");
  await expect(page.locator(".product-card__facts li", { hasText: "₹" })).toHaveCount(0);
  await expect(page.getByText("Price: awaiting confirmation")).toHaveCount(1);
  await expect(page.getByText("Currently unavailable")).toHaveCount(0);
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

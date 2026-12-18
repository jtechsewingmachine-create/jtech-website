import { test, expect } from "@playwright/test";

// F-17: stylish-stitcher is the only catalogue detail page; it asks with a v2 household request that keeps the machine.
test("detail stylish-stitcher: one h1, breadcrumb, the request keeps the machine", async ({ page }) => {
  const res = await page.goto("/machines/stylish-stitcher");
  expect(res?.status()).toBe(200);
  await expect(page.locator("h1")).toHaveCount(1);
  const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(crumbs.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
  await expect(crumbs.getByRole("link", { name: "Machines" })).toHaveAttribute("href", "/machines");
  await expect(crumbs.locator('[aria-current="page"]')).toHaveCount(1);
  const cta = page.locator(".detail-top__actions .btn--primary");
  await expect(cta).toHaveAttribute("href", "/enquiry?intent=help&topic=household&product=stylish-stitcher");
  await expect(page.locator('#others ~ * a[href="/machines/stylish-stitcher"]')).toHaveCount(0);
});

test("unknown model returns 404", async ({ request }) => {
  expect((await request.get("/machines/not-a-model")).status()).toBe(404);
});

test("the retired sample listings 301 to the traditional machine, which shows no sample price", async ({ page, request }) => {
  for (const slug of ["demo-model-2", "demo-model-3"]) {
    const res = await request.get(`/machines/${slug}`, { maxRedirects: 0 });
    expect(res.status()).toBe(301);
  }
  await page.goto("/machines/demo-model-2");
  await expect(page).toHaveURL(/\/machines\/traditional$/);
  await expect(page.locator("main")).not.toContainText("not a real offer");
  await expect(page.locator(".variant-card")).toHaveCount(2);
});

test("breadcrumb JSON-LD matches the visible trail and no Product schema is claimed", async ({ request }) => {
  const html = await (await request.get("/machines/stylish-stitcher")).text();
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const crumb = blocks.find((b) => b["@type"] === "BreadcrumbList");
  expect(crumb.itemListElement.map((i: { name: string }) => i.name)).toEqual(["Jtech Sewing Machines", "Machines", "Stylish Stitcher"]);
  expect(html).not.toContain('"@type":"Product"');
});

test("unknown specs render as awaiting confirmation, not blank", async ({ page }) => {
  await page.goto("/machines/stylish-stitcher");
  await expect(page.locator(".facts dd.pending").first()).toHaveText("Awaiting confirmation");
  await expect(page.locator(".facts dd:empty")).toHaveCount(0);
});

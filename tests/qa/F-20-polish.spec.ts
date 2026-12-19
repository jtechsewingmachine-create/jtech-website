import { test, expect } from "@playwright/test";

// F-20: polish that needed no owner input (workflow/POLISH.md "Done 2026-12-19").
const BASE = "http://127.0.0.1:3100";
const PRICE = "/enquiry?intent=price&product=embroidery";

test.describe("error-summary links move focus into the field (POLISH F-05)", () => {
  test("request form v2: the phone error link focuses the phone input", async ({ page }) => {
    await page.goto(BASE + PRICE);
    const checkBtn = page.getByRole("button", { name: "Check my request" });
    await expect(checkBtn).toBeEnabled();
    await page.fill("#req-place", "Dharwad");
    await checkBtn.click();
    const summary = page.locator(".error-summary");
    await expect(summary).toBeVisible();
    await summary.locator('a[href="#req-phone"]').click();
    await expect(page.locator("#req-phone")).toBeFocused();
    await expect(page.locator('label[for="req-phone"]')).toBeInViewport();
  });

  test("legacy enquiry form: the name error link focuses the name input", async ({ page }) => {
    await page.goto(BASE + "/enquiry?intent=general");
    await page.locator("form[data-ready]").waitFor();
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await page.locator('.error-summary a[href="#name"]').click();
    await expect(page.locator("#name")).toBeFocused();
  });
});

test("a selected option is not styled like an error (POLISH F-16 UI-4)", async ({ page }) => {
  await page.goto(BASE + PRICE);
  await expect(page.getByRole("button", { name: "Check my request" })).toBeEnabled();
  const option = page.locator(".choice__option").filter({ has: page.locator('input[value="call"]') });
  await option.locator("input").check();
  const border = await option.evaluate((el) => getComputedStyle(el).borderTopColor);
  expect(border).not.toBe("rgb(200, 22, 29)"); // --red is for errors
});

test("favicon.ico is served for older browsers (POLISH F-08 CR-4)", async ({ request }) => {
  const res = await request.get(BASE + "/favicon.ico");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toMatch(/icon/);
  expect((await res.body()).subarray(0, 4).toString("hex")).toBe("00000100");
});

test("at 768px an error link puts the field label below the two-row sticky header (F-20 UI-1)", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1000 });
  await page.goto(BASE + "/enquiry?intent=general");
  await page.locator("form[data-ready]").waitFor();
  await page.getByRole("button", { name: "Send enquiry" }).click();
  await page.locator('.error-summary a[href="#phone"]').click();
  await expect(page.locator("#phone")).toBeFocused();
  const headerBottom = await page.locator(".site-header").evaluate((el) => el.getBoundingClientRect().bottom);
  const labelTop = await page.locator('label[for="phone"]').evaluate((el) => el.getBoundingClientRect().top);
  expect(labelTop).toBeGreaterThanOrEqual(headerBottom);
});

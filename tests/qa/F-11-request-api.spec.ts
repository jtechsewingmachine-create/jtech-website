import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

// F-11: request API v2 through the same-origin Next proxy to the real Go API (in-memory store).
// Case IDs refer to the handoff's acceptance register. Synthetic data only; nothing is sent anywhere.

const body = (over: Record<string, unknown> = {}) => ({
  intent: "price",
  productId: "embroidery",
  locale: "en-IN",
  place: { town: "Pune" },
  phone: "9000000001",
  reply: "wa",
  recipient: { type: "jtech" },
  noticeVersion: "response-en-v1",
  ...over,
});

// The API is shared across projects and tests, so every attempt gets its own key.
const key = () => `t_${randomUUID()}`;

test("Q01: direct price request returns a receipt with no private details, not cacheable", async ({ request }) => {
  const res = await request.post("/api/enquiries", { data: body(), headers: { "Idempotency-Key": key() } });
  expect(res.status()).toBe(201);
  expect(res.headers()["cache-control"]).toBe("no-store");
  const r = await res.json();
  expect(r).toEqual({ reference: expect.stringMatching(/^JT-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/), state: "received", recipient: "jtech", reply: "wa" });
  expect(JSON.stringify(r)).not.toContain("9000000001");
});

test("C07: simultaneous identical sends through the proxy make one case and one reference", async ({ request }) => {
  const k = key();
  const all = await Promise.all(Array.from({ length: 5 }, () => request.post("/api/enquiries", { data: body(), headers: { "Idempotency-Key": k } })));
  const statuses = all.map((r) => r.status()).sort();
  expect(statuses).toEqual([200, 200, 200, 200, 201]);
  const refs = new Set(await Promise.all(all.map(async (r) => (await r.json()).reference)));
  expect(refs.size).toBe(1);
});

test("C09/C10: replay returns the same receipt; the same key with changed details is refused", async ({ request }) => {
  const k = key();
  const first = await (await request.post("/api/enquiries", { data: body(), headers: { "Idempotency-Key": k } })).json();
  const again = await request.post("/api/enquiries", { data: body(), headers: { "Idempotency-Key": k } });
  expect(again.status()).toBe(200);
  expect(await again.json()).toEqual(first);
  const changed = await request.post("/api/enquiries", { data: body({ reply: "call" }), headers: { "Idempotency-Key": k } });
  expect(changed.status()).toBe(409);
  expect(await changed.text()).not.toContain(first.reference);
});

test("C03/C13: invalid fields come back as codes; server-owned fields and bad keys are refused", async ({ request }) => {
  const bad = await request.post("/api/enquiries", {
    data: body({ place: { pin: "58002" }, phone: "12345", reply: "" }),
    headers: { "Idempotency-Key": key() },
  });
  expect(bad.status()).toBe(422);
  expect((await bad.json()).errors).toEqual({ place: "format", phone: "format", reply: "required" });

  const owned = await request.post("/api/enquiries", { data: body({ status: "resolved" }), headers: { "Idempotency-Key": key() } });
  expect(owned.status()).toBe(422);
  expect((await owned.json()).errors).toEqual({ request: "unexpected_field" });

  const shortKey = await request.post("/api/enquiries", { data: body(), headers: { "Idempotency-Key": "short" } });
  expect(shortKey.status()).toBe(400);
});

test("named shops and visits stay off: the server refuses them even when the page is bypassed", async ({ request }) => {
  const shop = await request.post("/api/enquiries", {
    data: body({ recipient: { type: "named_shop", id: "FIXTURE-B", revision: 2, selectionToken: "x" } }),
    headers: { "Idempotency-Key": key() },
  });
  expect(shop.status()).toBe(422);
  expect((await shop.json()).errors).toEqual({ recipient: "unavailable" });
  const visit = await request.post("/api/enquiries", { data: body({ intent: "visit" }), headers: { "Idempotency-Key": key() } });
  expect((await visit.json()).errors).toEqual({ intent: "unavailable" });
});

test("legacy enquiries without a key still work (existing form)", async ({ request }) => {
  const res = await request.post("/api/enquiries", { data: { name: "Asha", phone: "98765 43210", intent: "general" } });
  expect(res.status()).toBe(201);
  expect(await res.json()).toEqual({ ok: true });
});

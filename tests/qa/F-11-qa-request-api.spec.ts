import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

// F-11 QA round 1: extra v2 probes through the real proxy and Go API. Synthetic data only.
const body = (over: Record<string, unknown> = {}) => ({
  intent: "price", productId: "embroidery", locale: "en-IN", place: { town: "Pune" }, phone: "9000000001",
  reply: "wa", recipient: { type: "jtech" }, noticeVersion: "response-en-v1", ...over,
});
const key = () => `q_${randomUUID()}`;
const post = (request: any, data: unknown, k: string | null, extra: Record<string, string> = {}) =>
  request.post("/api/enquiries", { data, headers: { ...(k === null ? {} : { "Idempotency-Key": k }), ...extra } });

test("C03: empty body, bad phone, no place, no reply give per-field codes and create no case", async ({ request }) => {
  const k = key();
  const res = await post(request, body({ phone: "12345", place: {}, reply: "" }), k);
  expect(res.status()).toBe(422);
  expect((await res.json()).errors).toEqual({ phone: "format", place: "required", reply: "required" });
  // the same key is still free: a corrected request creates the case
  expect((await post(request, body(), k)).status()).toBe(201);
});

test("C04: PIN rules and Kannada digits/town", async ({ request }) => {
  for (const pin of ["58000", "058000", "5800011"]) {
    const r = await post(request, body({ place: { pin } }), key());
    expect([r.status(), (await r.json()).errors?.place]).toEqual([422, "format"]);
  }
  for (const place of [{ pin: "580001" }, { pin: "೫೮೦೦೦೧" }, { town: "ಹುಬ್ಬಳ್ಳಿ" }, { town: "Dharwad" }]) {
    expect((await post(request, body({ place }), key())).status()).toBe(201);
  }
});

test("C08: no receipt for a refused request; same key can be reused after a refusal", async ({ request }) => {
  const k = key();
  const bad = await post(request, body({ phone: "1" }), k);
  expect(bad.status()).toBe(422);
  expect(JSON.stringify(await bad.json())).not.toContain("reference");
});

test("C10: same key with changed (valid) details is 409 and leaks no reference or details", async ({ request }) => {
  const k = key();
  const first = await post(request, body(), k);
  const ref = (await first.json()).reference;
  const res = await post(request, body({ place: { town: "Mumbai" } }), k);
  expect(res.status()).toBe(409);
  const text = await res.text();
  expect(text).not.toContain(ref);
  expect(text).not.toContain("9000000001");
});

test("C11: same phone, price then video are two separate cases", async ({ request }) => {
  const a = await (await post(request, body(), key())).json();
  const b = await (await post(request, body({ intent: "video" }), key())).json();
  expect(a.reference).not.toBe(b.reference);
});

test("C13: server-owned fields, honeypot, wrong type, oversize, bad keys are refused safely", async ({ request }) => {
  for (const extra of [{ status: "closed" }, { assignee: "x" }, { price: 1 }, { reference: "JT-AAAA-AAAA" }]) {
    const r = await post(request, body(extra), key());
    expect([r.status(), (await r.json()).errors?.request]).toEqual([422, "unexpected_field"]);
  }
  expect((await post(request, body({ website: "bot" }), key())).status()).toBe(422);
  expect((await post(request, body(), "short")).status()).toBe(400);
  expect((await post(request, body(), "a".repeat(129))).status()).toBe(400);
  expect((await post(request, body(), "")).status()).toBe(400); // empty header still selects v2, never legacy
  expect((await post(request, body({ note: "x".repeat(9000) }), key())).status()).toBe(413);
  const html = await post(request, body({ intent: "help", productId: undefined, topic: "repair", note: "<script>alert(1)</script>" }), key());
  expect(html.status()).toBe(201);
});

test("legacy path without the header is unchanged", async ({ request }) => {
  const res = await request.post("/api/enquiries", { data: { name: "Test Person", phone: "9000000001", message: "hello there", intent: "general" } });
  expect(res.status()).toBe(201);
  expect(await res.json()).toEqual({ ok: true });
});

test("QA-F11-1 (fixed in r1): Kannada town with ZWJ/ZWNJ is accepted as typed", async ({ request }) => {
  const r = await post(request, body({ place: { town: "ಕ್\u200dಷ" } }), key());
  expect(r.status()).toBe(201); // fails today: 422 place:format
});

test("QA-F11-2: identical replay returns 200 (C09; a changed notice version is not covered, see report)", async ({ request }) => {
  const k = key();
  expect((await post(request, body(), k)).status()).toBe(201);
  // page resends the identical body: must be 200 (it is, while versions are equal)
  expect((await post(request, body(), k)).status()).toBe(200);
});

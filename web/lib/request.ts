/**
 * Request API v2 client (F-14). Mirrors the Go rules in api/request.go so the visitor sees the same
 * answer before sending; the API stays the authority. Keep both in sync (D-046).
 */
import type { Locale } from "./i18n";

/** "visit" is offered only for a verified visit site (F-15); the API also refuses it unless VISIT_REQUESTS is on. */
export type SalesIntent = "price" | "video" | "visit";
export const SALES_INTENTS: readonly SalesIntent[] = ["price", "video", "visit"];
export const isSalesIntent = (v: unknown): v is SalesIntent => SALES_INTENTS.includes(v as SalesIntent);

export type Reply = "call" | "wa";

/** What the visitor typed; kept as typed so a correction never loses their spelling. */
export interface Draft {
  place: string;
  phone: string;
  reply: Reply | "";
  shop: string; // "Shop that helped you", optional free text
}

export type Field = "place" | "phone" | "reply" | "shop";
export type FieldErrors = Partial<Record<Field, "required" | "format">>;

export const NOTICE_VERSION: Record<Locale, string> = { en: "response-en-v1", kn: "response-kn-v1" };
const API_LOCALE: Record<Locale, string> = { en: "en-IN", kn: "kn-IN" };

const TOWN_MIN = 2;
const TOWN_MAX = 55;
const INTRO_MAX = 55;

/** Kannada digits (೦–೯) to ASCII, as the API does. */
export const asciiDigits = (s: string) => s.replace(/[\u0CE6-\u0CEF]/g, (d) => String(d.charCodeAt(0) - 0x0ce6));

const collapse = (s: string) => s.trim().split(/\s+/).filter(Boolean).join(" ");
const runes = (s: string) => [...s].length;

/** One field takes a town or a PIN: digits only (after Kannada digits are converted) means a PIN. */
export function parsePlace(raw: string): { town?: string; pin?: string } | "required" | "format" {
  const v = collapse(asciiDigits(raw));
  if (!v) return "required";
  if (/^[\d ]+$/.test(v)) {
    const pin = v.replace(/ /g, "");
    return /^[1-9]\d{5}$/.test(pin) ? { pin } : "format";
  }
  const town = collapse(raw); // keep the visitor's own script and spelling
  return validTown(town) ? { town } : "format";
}

/** Starts with a letter; then letters, combining marks, ZWNJ/ZWJ, spaces and . ' ’ - (api validTown). */
export function validTown(s: string): boolean {
  const n = runes(s);
  return n >= TOWN_MIN && n <= TOWN_MAX && /^\p{L}[\p{L}\p{M}\u200C\u200D .'’-]*$/u.test(s);
}

/** Accepts separators, a pasted +91/91/0 and Kannada digits; returns the 10-digit mobile or null. */
export function normaliseMobile(raw: string): string | null {
  const s = asciiDigits(raw).replace(/[\s\-().]/g, "");
  const m = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(s);
  return m ? m[1] : null;
}

/** For the review screen: the number as the owner will recognise it. Never put it in a URL. */
export const formatMobile = (m: string) => `${m.slice(0, 5)} ${m.slice(5)}`;

export function validateDraft(d: Draft): FieldErrors {
  const e: FieldErrors = {};
  const place = parsePlace(d.place);
  if (typeof place === "string") e.place = place;
  if (!d.phone.trim()) e.phone = "required";
  else if (!normaliseMobile(d.phone)) e.phone = "format";
  if (!d.reply) e.reply = "required";
  const shop = collapse(d.shop);
  // Control characters only (Cc), as Go's unicode.IsControl; format characters such as ZWJ are allowed (CR-5).
  if (shop && (runes(shop) > INTRO_MAX || /\p{Cc}/u.test(shop))) e.shop = "format";
  return e;
}

/** The exact body the API receives. Built once per reviewed draft and resent unchanged on a replay. */
export function buildPayload(intent: SalesIntent, locale: Locale, d: Draft) {
  const place = parsePlace(d.place) as { town?: string; pin?: string };
  const shop = collapse(d.shop);
  return {
    intent,
    productId: "embroidery",
    locale: API_LOCALE[locale],
    place,
    phone: normaliseMobile(d.phone) ?? "",
    reply: d.reply,
    recipient: { type: "jtech" },
    ...(shop ? { introduction: { source: "manual", nameOrCode: shop } } : {}),
    noticeVersion: NOTICE_VERSION[locale],
  };
}

export type Payload = ReturnType<typeof buildPayload>;

export interface Receipt {
  reference: string;
  recipient: string;
  reply: Reply;
}

export type SendResult =
  | { kind: "sent"; receipt: Receipt }
  | { kind: "invalid"; errors: FieldErrors; other: boolean } // nothing was saved
  | { kind: "conflict" } // this key was used for different details: a new review is needed
  | { kind: "throttled" }
  | { kind: "failed" } // refused before anything was stored (400, 403, 413, 415): nothing was saved
  | { kind: "unknown" }; // may or may not have arrived: resend the same attempt before anything else

const FIELD_FROM_API: Record<string, Field> = { place: "place", phone: "phone", reply: "reply", introduction: "shop" };

/**
 * One attempt. The same key + the same body is safe to repeat: the API returns the stored receipt
 * (200) instead of creating a second request (C07, C09). Anything that may have reached the API
 * without an answer is "unknown", never "failed".
 */
export async function sendRequest(key: string, payload: Payload, website = ""): Promise<SendResult> {
  let res: Response;
  try {
    res = await fetch("/api/enquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(website ? { ...payload, website } : payload),
      cache: "no-store",
    });
  } catch {
    return { kind: "unknown" };
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if ((res.status === 200 || res.status === 201) && body && typeof body.reference === "string") {
    return { kind: "sent", receipt: { reference: body.reference, recipient: String(body.recipient), reply: body.reply as Reply } };
  }
  if (res.status === 409) return { kind: "conflict" };
  if (res.status === 429) return { kind: "throttled" };
  if (res.status === 422 && body && typeof body.errors === "object" && body.errors) {
    const errors: FieldErrors = {};
    let other = false;
    for (const [k, v] of Object.entries(body.errors as Record<string, string>)) {
      const f = FIELD_FROM_API[k];
      if (f) errors[f] = v === "required" ? "required" : "format";
      else other = true;
    }
    return { kind: "invalid", errors, other };
  }
  // The API answers these before it looks up or stores anything (request_handler.go), so nothing was saved.
  // 403: the proxy/API refused the caller before reading the request; also nothing was saved.
  if (res.status === 400 || res.status === 403 || res.status === 413 || res.status === 415) return { kind: "failed" };
  return { kind: "unknown" }; // 5xx, proxy timeout, an unreadable reply
}

/** 128 bits of randomness in the API's key alphabet. */
export function newAttemptKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

/**
 * Tab-local storage for the draft (sessionStorage: gone when the tab closes, never sent anywhere).
 * It is restored only when the URL carries `resume=1`, which this page adds itself; a fresh visit
 * from a link never sees someone else's draft (C06).
 */
export const DRAFT_KEY = "jt-request";

export interface Stored {
  intent: SalesIntent;
  step: "edit" | "review" | "pending" | "sent";
  draft: Draft;
  attempt?: { key: string; payload: Payload }; // the reviewed draft being sent; kept until resolved
  receipt?: Receipt; // after success the draft is gone; only the receipt remains
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/**
 * Reads this tab's stored request and checks its shape (QA-4): anything missing or of the wrong type is
 * dropped, so a damaged or hand-edited entry falls back to the nearest safe step instead of crashing.
 */
export function loadStored(intent: SalesIntent): Stored | null {
  let raw: Record<string, unknown> | null;
  try {
    raw = obj(JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null"));
  } catch {
    return null;
  }
  if (!raw || raw.intent !== intent) return null;
  const d = obj(raw.draft) ?? {};
  const reply = d.reply === "call" || d.reply === "wa" ? d.reply : "";
  const draft: Draft = { place: str(d.place), phone: str(d.phone), reply, shop: str(d.shop) };

  const a = obj(raw.attempt);
  const p = a && obj(a.payload);
  const attempt =
    a && p && typeof a.key === "string" && obj(p.place) && typeof p.phone === "string" && typeof p.locale === "string"
      ? { key: a.key, payload: p as unknown as Payload }
      : undefined;

  const r = obj(raw.receipt);
  const receipt =
    r && typeof r.reference === "string" ? { reference: r.reference, recipient: str(r.recipient), reply: (r.reply === "wa" ? "wa" : "call") as Reply } : undefined;

  const step = raw.step;
  if (step === "sent") return receipt ? { intent, step, draft: { place: "", phone: "", reply: "", shop: "" }, receipt } : null;
  if ((step === "pending" || step === "review") && attempt) return { intent, step, draft, attempt };
  return { intent, step: "edit", draft };
}

export function saveStored(s: Stored | null) {
  try {
    if (s) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(s));
    else sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Storage blocked: the form still works; only resume after a language switch is lost.
  }
}

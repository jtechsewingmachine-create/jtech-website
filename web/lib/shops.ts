/**
 * Shop directory (F-15; handoff SERVICES §2 "Location" and §3 `GET /api/locations`).
 *
 * Server-only. Lives in the web app, not the Go API, so `/locations` never waits for a sleeping API
 * (Render free plan, D-038); the shape matches the handoff contract so it can move behind an API later.
 *
 * Only listings Jtech has verified go in APPROVED, and there are none yet (PENDING P-11). The fictional
 * examples are gone (D-047). Tests point SHOP_FIXTURES at a JSON file outside `web/`, so no fixture code,
 * name or town is ever part of the production build; a production deployment ignores the variable.
 */
import { readFile } from "node:fs/promises";
import { parsePlace } from "./request";

/** Separate capabilities: one never implies another (handoff UX "List, map and no match" 2). */
export const CAPABILITIES = ["price", "demo", "home", "repair", "supplies", "training"] as const;
export type Capability = (typeof CAPABILITIES)[number];
export const isCapability = (v: unknown): v is Capability => CAPABILITIES.includes(v as Capability);

export interface Listing {
  /** Stable public code. */
  code: string;
  /** Approved display name. */
  name: string;
  /** Verified town, as it is displayed. */
  town: string;
  /** Other spellings of the same town (for example "Hubli"). */
  aliases?: string[];
  /** PIN codes the listing is found by. */
  pins?: string[];
  /** Area within the town. */
  area?: string;
  /** Verified public address only; never a home address. */
  address?: string;
  capabilities: Capability[];
  /** Jtech's own staffed demo site: accepts visit requests (they still go to Jtech, D-046). */
  visit?: boolean;
  /** Date of the last verification check (YYYY-MM-DD). */
  checked: string;
  active: boolean;
  /** Bumped whenever the public name, capabilities or sharing terms change: a buyer's permission names it. */
  revision?: number;
  /** Has agreed to receive named price requests with the buyer's permission (F-16, behind NAMED_SHOPS). */
  named?: boolean;
}

export const revisionOf = (l: Listing) => (Number.isInteger(l.revision) && l.revision! >= 1 ? l.revision! : 1);

/**
 * Named-shop requests (F-16): off unless NAMED_SHOPS=on on the server, and until partner agreements and the
 * sharing notice are approved (PENDING P-14). The Go API has its own switch with the same name.
 */
export const namedShopsOn = () => process.env.NAMED_SHOPS === "on";

/** A shop that can receive a named price request now. Any failure means "no". */
export async function namedShop(code: string): Promise<Listing | null> {
  if (!namedShopsOn() || !SHOP_CODE.test(code)) return null;
  try {
    const { listings } = await loadSource();
    return listings.find((l) => l.code === code && l.active && l.named === true && l.capabilities.includes("price")) ?? null;
  } catch {
    return null;
  }
}

/** Shape of a public shop code, as the API checks it. */
export const SHOP_CODE = /^[A-Z0-9][A-Z0-9-]{1,23}$/;

/**
 * A scanned or typed shop code (`?shop=`): the active listing it names, "unknown", or "failed" when the
 * directory could not be read. A retired or paused code never resolves, so an old QR never names a new business.
 */
export async function introShop(raw: string): Promise<Listing | "unknown" | "failed"> {
  const code = raw.trim().toUpperCase();
  if (!SHOP_CODE.test(code)) return "unknown";
  try {
    const { listings } = await loadSource();
    return listings.find((l) => l.code === code && l.active) ?? "unknown";
  } catch {
    return "failed";
  }
}

/** Verified listings. Empty until the owner confirms shops (PENDING P-11). */
const APPROVED: Listing[] = [];

/** Common other spellings of Karnataka towns, so "Hubli" finds a listing filed as "Hubballi". */
/** A Map, not an object: a typed "constructor" or "__proto__" must not reach Object.prototype (QA-1). */
const TOWN_ALIASES = new Map<string, string>([
  ["hubli", "Hubballi"],
  ["ಹುಬ್ಬಳ್ಳಿ", "Hubballi"],
  ["dharwar", "Dharwad"],
  ["ಧಾರವಾಡ", "Dharwad"],
  ["belgaum", "Belagavi"],
  ["ಬೆಳಗಾವಿ", "Belagavi"],
  ["bangalore", "Bengaluru"],
  ["ಬೆಂಗಳೂರು", "Bengaluru"],
  ["mysore", "Mysuru"],
  ["ಮೈಸೂರು", "Mysuru"],
  ["gulbarga", "Kalaburagi"],
  ["ಕಲಬುರಗಿ", "Kalaburagi"],
  ["bellary", "Ballari"],
  ["ಬಳ್ಳಾರಿ", "Ballari"],
  ["shimoga", "Shivamogga"],
  ["ಶಿವಮೊಗ್ಗ", "Shivamogga"],
  ["mangalore", "Mangaluru"],
  ["ಮಂಗಳೂರು", "Mangaluru"],
  ["bijapur", "Vijayapura"],
  ["ವಿಜಯಪುರ", "Vijayapura"],
  ["gadag", "Gadag"],
  ["ಗದಗ", "Gadag"],
]);

const fold = (s: string) => s.normalize("NFC").toLocaleLowerCase("en-IN").replace(/\s+/g, " ").trim();

/** The display form of a typed town: its standard spelling when it is a known alias, otherwise as typed. */
export function standardTown(typed: string): string {
  return TOWN_ALIASES.get(fold(typed)) ?? typed.trim().replace(/\s+/g, " ");
}

function townMatches(l: Listing, town: string): boolean {
  const want = fold(standardTown(town));
  return [l.town, ...(l.aliases ?? [])].some((n) => fold(standardTown(n)) === want);
}

interface Source {
  listings: Listing[];
  /** Test fixtures only: towns whose lookup fails, to show the failed-lookup state. */
  failTowns?: string[];
}

async function loadSource(): Promise<Source> {
  const file = process.env.SHOP_FIXTURES;
  if (file && process.env.VERCEL_ENV !== "production") {
    const raw = JSON.parse(await readFile(file, "utf8")) as Source;
    return { listings: Array.isArray(raw.listings) ? raw.listings : [], failTowns: raw.failTowns ?? [] };
  }
  return { listings: APPROVED };
}

export type ShopLookup =
  /** No place typed: every active listing (filtered by need). */
  | { status: "list"; listings: Listing[] }
  /** Typed something that is neither a town nor a 6-digit PIN. */
  | { status: "invalid"; query: string }
  /** A valid town or PIN with confirmed listings. `place` is the visitor's own spelling (QA-3). */
  | { status: "match"; query: string; place: string; listings: Listing[] }
  /**
   * A valid town or PIN, no confirmed listing for this need: a different state from a failed lookup (M03).
   * `inTown` counts this place's listings for other needs, so "no shop here" is never claimed when there is one (QA-2).
   */
  | { status: "none"; query: string; place: string; inTown: number }
  /** The directory could not be read. Never shown as "no shop" (handoff UX 4). */
  | { status: "failed"; query: string };

/** Town or PIN search, filtered by capability. Raw searches are never logged or stored. */
export async function lookupShops(query: string, need: Capability | null): Promise<ShopLookup> {
  const q = query.trim();
  const parsed = q ? parsePlace(q) : null;
  if (parsed === "format" || parsed === "required") return { status: "invalid", query: q };

  let src: Source;
  try {
    src = await loadSource();
    if (parsed?.town && src.failTowns?.some((t) => fold(t) === fold(parsed.town!))) throw new Error("lookup failed");
  } catch {
    return { status: "failed", query: q };
  }

  const active = src.listings.filter((l) => l.active);
  const fits = (l: Listing) => !need || l.capabilities.includes(need);
  if (!parsed) return { status: "list", listings: active.filter(fits) };

  const place = parsed.pin ?? parsed.town!;
  const here = active.filter((l) => (parsed.pin ? l.pins?.includes(parsed.pin) : townMatches(l, parsed.town!)));
  const found = here.filter(fits);
  return found.length
    ? { status: "match", query: q, place, listings: found }
    : { status: "none", query: q, place, inTown: here.length };
}

/** One rule for a visit site, used by the list, the request page and the machine page (CR-1). */
export const isVisitSite = (l: Listing) => l.active && l.visit === true && l.capabilities.includes("demo");

/** The verified visit site with this code, if one accepts visit requests now. Any failure means "no". */
export async function visitSite(code: string): Promise<Listing | null> {
  try {
    const { listings } = await loadSource();
    return listings.find((l) => isVisitSite(l) && l.code === code) ?? null;
  } catch {
    return null;
  }
}

/** The first verified visit site, for the machine page's "At Jtech in Hubballi" option. */
export async function firstVisitSite(): Promise<Listing | null> {
  try {
    const { listings } = await loadSource();
    return listings.find(isVisitSite) ?? null;
  } catch {
    return null;
  }
}

/**
 * Language (D-045). English is the indexed language; Kannada is a draft translation chosen with the
 * header switch, stored in the `lang` cookie, and rendered server-side on the same URLs.
 * Kannada copy is uncertified: a local speaker must review it before /kn/ URLs or hreflang are added.
 */
import { cookies } from "next/headers";
import { messages, type Messages } from "./messages";

export const locales = ["en", "kn"] as const;
export type Locale = (typeof locales)[number];
export const LANG_COOKIE = "lang";

export const isLocale = (v: unknown): v is Locale => v === "en" || v === "kn";

/** The visitor's chosen language. Reading the cookie makes the page render per request. */
export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLocale(v) ? v : "en";
}

export async function getMessages(): Promise<{ locale: Locale; t: Messages }> {
  const locale = await getLocale();
  return { locale, t: messages[locale] };
}

const ORIGIN = "http://return.invalid";

/**
 * A same-site return address, or "/". Browsers strip tabs and newlines and treat "\\" like "/" when
 * they parse a Location header, so "/\t/evil.com" would become "//evil.com": reject every control
 * character, whitespace and backslash first, then let the URL parser decide and keep only the path,
 * query and hash of a same-origin result.
 */
export function safeReturnPath(raw: string | null | undefined): string {
  if (!raw || raw.length > 500 || !raw.startsWith("/") || /[\u0000-\u0020\u007f-\u009f\\]/.test(raw)) return "/";
  try {
    const u = new URL(raw, ORIGIN);
    if (u.origin !== ORIGIN) return "/";
    const path = u.pathname + u.search + u.hash;
    return path.startsWith("//") ? "/" : path;
  } catch {
    return "/";
  }
}

/** The path of a same-site Referer, for the no-JS fallback switch that cannot know the current page. */
export function refererPath(referer: string | null, host: string | null): string {
  if (!referer || !host) return "/";
  try {
    const r = new URL(referer);
    return r.host === host ? safeReturnPath(r.pathname + r.search) : "/";
  } catch {
    return "/";
  }
}

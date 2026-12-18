/**
 * Language switch without JavaScript: /language?to=kn&back=/machines sets the `lang` cookie and returns
 * the visitor to the same page (D-045). Only same-site paths are accepted as `back`.
 */
import { LANG_COOKIE, isLocale, refererPath, safeReturnPath } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const url = new URL(req.url);
  const to = url.searchParams.get("to");
  const rawBack = url.searchParams.get("back");
  const back = rawBack !== null ? safeReturnPath(rawBack) : refererPath(
          req.headers.get("referer"),
          // The Host the browser used; req.url's host can be the server's own bind address.
          req.headers.get("x-forwarded-host") ?? req.headers.get("host"),
        );
  // Behind Vercel the request URL can read http; the forwarded protocol tells the truth.
  const https = url.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
  const headers = new Headers({
    Location: back,
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex",
  });
  if (isLocale(to)) {
    headers.append("Set-Cookie", `${LANG_COOKIE}=${to}; Path=/; Max-Age=31536000; SameSite=Lax${https ? "; Secure" : ""}`);
  }
  return new Response(null, { status: 303, headers });
}

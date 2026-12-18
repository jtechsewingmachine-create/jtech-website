import type { Locale } from "@/lib/i18n";

/**
 * The link to the other language, shared by the client switch and its server fallback so both render
 * the same markup. The label is written in the language it switches to, so a Kannada reader can find it
 * on an English page and vice versa. Without `back`, /language returns to the referring page.
 */
export function LanguageLink({ locale, back }: { locale: Locale; back?: string }) {
  const to: Locale = locale === "en" ? "kn" : "en";
  const href = back ? `/language?to=${to}&back=${encodeURIComponent(back)}` : `/language?to=${to}`;
  return (
    <a className="lang-switch" href={href} hrefLang={to} lang={to} rel="nofollow">
      <span aria-hidden="true" className="lang-switch__glyph">
        {to === "kn" ? "ಅ" : "A"}
      </span>
      {to === "kn" ? "ಕನ್ನಡ" : "English"}
    </a>
  );
}

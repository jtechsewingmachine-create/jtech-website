import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Red_Hat_Display, Red_Hat_Text, Noto_Sans_Kannada } from "next/font/google";
import { Logo } from "@/components/Logo";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { NavLinks } from "@/components/NavLinks";
import { LanguageLink } from "@/components/LanguageLink";
import { RouteFocus } from "@/components/RouteFocus";
import { Pin } from "@/components/Icons";
import { mainNav, footerNav } from "@/lib/nav";
import { getMessages } from "@/lib/i18n";
import { site } from "@/lib/site.config";
import { siteJsonLd } from "@/lib/seo";
import "./globals.css";

// Headings keep Red Hat Display (D-010); body text uses its companion Red Hat Text. Kannada glyphs are
// not in Red Hat, so Noto Sans Kannada follows in the stack and the browser picks it per character.
// next/font self-hosts all three; it fetches from Google Fonts at build time only.
const display = Red_Hat_Display({ subsets: ["latin"], display: "swap", variable: "--font-display" });
const text = Red_Hat_Text({ subsets: ["latin"], display: "swap", variable: "--font-text" });
const kannada = Noto_Sans_Kannada({
  subsets: ["kannada"],
  display: "swap",
  variable: "--font-kn",
  preload: false, // most visitors read English; Kannada loads when Kannada text appears
});

/**
 * Site-wide metadata defaults. Per-page values come from lib/routes.ts via
 * seoFor(), which overrides these. metadataBase makes every relative URL in
 * metadata resolve to an absolute one, which canonicals and OG tags require.
 */
export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s` },
  description: site.description,
  applicationName: site.name,
  formatDetection: { telephone: false },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getMessages();
  // Same markup as the client switch; with no `back`, /language returns to the referring page.
  const fallbackSwitch = <LanguageLink locale={locale} />;

  return (
    <html lang={locale} className={`${display.variable} ${text.variable} ${kannada.variable}`}>
      <body>
        {/* Organization + WebSite, once per site. Page-level schema goes in the page. */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd()) }} />
        <a className="skip-link" href="#main">
          {t.skip}
        </a>

        <p className="preview-bar">{t.preview}</p>

        <header className="site-header">
          <div className="container site-header__inner">
            <Link href="/" className="site-header__logo" aria-label={t.homeLabel}>
              <Logo />
            </Link>
            {/* Real anchors, so crawlers can follow navigation. Never div onClick. */}
            <nav aria-label={t.nav.main} className="site-nav">
              <NavLinks items={mainNav(t)} />
            </nav>
            <div className="site-header__utils">
              <Link href="/locations" className="util-link">
                <Pin />
                <span>{t.nav.shop}</span>
              </Link>
              <Suspense fallback={fallbackSwitch}>
                <LanguageSwitch locale={locale} />
              </Suspense>
            </div>
          </div>
        </header>

        {/* One <main> per page. The render check asserts it has real content. */}
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <RouteFocus />

        <footer className="site-footer">
          <div className="container site-footer__inner">
            <div className="site-footer__brand">
              <Link href="/" className="site-footer__logo" aria-label={t.homeLabel}>
                <Logo />
              </Link>
              <p>{t.footer.blurb}</p>
            </div>
            <nav aria-label={t.footer.label} className="site-footer__nav">
              {footerNav(t).map((group) => (
                <div key={group.heading}>
                  <h2>{group.heading}</h2>
                  <ul>
                    {group.links.map((l) => (
                      <li key={l.href}>
                        <Link href={l.href}>{l.label}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>
          <div className="container site-footer__legal">
            <p>
              © {new Date().getFullYear()} {site.organization.legalName}
            </p>
            <p>{t.footer.prototype}</p>
          </div>
        </footer>
      </body>
    </html>
  );
}

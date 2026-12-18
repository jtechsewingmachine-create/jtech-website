import Link from "next/link";
import { seoFor, breadcrumbJsonLd } from "@/lib/seo";
import { getMessages } from "@/lib/i18n";
import { helpHref } from "@/lib/help";
import { Img } from "@/components/Img";
import { ArrowRight, Store } from "@/components/Icons";

const PATH = "/machines/home-sewing";

export const metadata = seoFor(PATH);

/**
 * Home sewing machines (handoff screen `sew`; flow_house, flow_white; F-17). The traditional black machine next
 * to the white Stylish Stitcher, in plain terms, with "Find a shop" kept beside the direct question. No price,
 * no stitch counts or specifications that are not confirmed (Q08).
 */
export default async function HomeSewingPage() {
  const { t } = await getMessages();
  const s = t.homeSew;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd(PATH)) }} />
      <nav aria-label="Breadcrumb" className="container breadcrumb">
        <ol>
          <li>
            <Link href="/machines">{t.emb.crumbMachines}</Link>
          </li>
          <li>
            <span aria-current="page">{s.crumb}</span>
          </li>
        </ol>
      </nav>

      <section className="container section page-intro" aria-labelledby="sew-title">
        <h1 id="sew-title">{s.title}</h1>
        <p className="lede">{s.lede}</p>
      </section>

      <section className="container section section--tight" aria-label={s.title}>
        <ul className="sew-choices" role="list">
          <li>
            <Link href="/machines/traditional" className="machine-card machine-card--sew">
              <span className="machine-card__media machine-card__media--pending">
                <span>{s.noPhoto}</span>
              </span>
              <span className="machine-card__body">
                <span className="machine-card__title">{s.tradTitle}</span>
                <span className="machine-card__sub">{s.tradText}</span>
                <span className="link-arrow">{s.tradCta}</span>
              </span>
            </Link>
          </li>
          <li>
            <Link href="/machines/stylish-stitcher" className="machine-card machine-card--sew">
              <span className="machine-card__media">
                <Img
                  src="/images/stylish-stitcher-studio.jpg"
                  alt={t.home.sewAlt}
                  width={1800}
                  height={1316}
                  sizes="(max-width: 40rem) 100vw, 480px"
                  priority
                />
                <span className="media-tag">{t.tags.studio}</span>
              </span>
              <span className="machine-card__body">
                <span className="machine-card__title">{s.whiteTitle}</span>
                <span className="machine-card__sub">{s.whiteText}</span>
                <span className="link-arrow">{s.whiteCta}</span>
              </span>
            </Link>
          </li>
        </ul>
      </section>

      <section className="container section section--tight split-cards">
        <div className="split-card">
          <h2>{s.tableTitle}</h2>
          <p>{s.tableText}</p>
          <Link href="/machines/traditional#choose" className="link-arrow">
            {s.tradCta}
          </Link>
        </div>
        <div className="split-card">
          <h2>{s.shopsTitle}</h2>
          <p>{s.shopsText}</p>
          <Link href="/locations?need=home" className="btn btn--outline">
            <Store />
            {s.shopsCta}
          </Link>
        </div>
        <div className="split-card">
          <h2>{s.askTitle}</h2>
          <p>{s.askText}</p>
          <Link href={helpHref({ topic: "household" })} className="btn btn--primary">
            {s.askCta}
            <ArrowRight />
          </Link>
        </div>
      </section>
    </>
  );
}

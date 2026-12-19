import Link from "next/link";
import { Img } from "@/components/Img";
import { seoFor } from "@/lib/seo";
import { products } from "@/lib/products";
import { ProductGrid } from "@/components/ProductCard";
import { getMessages } from "@/lib/i18n";
import { ArrowRight } from "@/components/Icons";

const PATH = "/machines";

export const metadata = seoFor(PATH);

/**
 * The machine list. Its own copy is in English and Kannada (F-17, UI-2); the demo product card below still
 * reads from the English catalogue, so in Kannada it carries its own note and lang="en".
 */
export default async function MachinesPage() {
  const { locale, t } = await getMessages();
  const l = t.list;

  return (
    <>
      <section className="container section page-intro">
        <h1>
          {l.h1Pre}
          <span className="accent">{l.h1Accent}</span>
          {l.h1Post}
        </h1>
        <p className="lede">{l.lede}</p>
      </section>

      {/* The embroidery machine has its own page (F-13); this is the way to it from the machine list. */}
      <div className="container section section--tight">
        <Link href="/machines/embroidery" className="machine-card machine-card--wide">
          <span className="machine-card__media">
            <Img
              src="/images/embroidery-machine-front.webp"
              alt={t.emb.cardAlt}
              width={1536}
              height={1152}
              sizes="(max-width: 40rem) 100vw, 400px"
            />
            <span className="media-tag">{t.tags.photo}</span>
          </span>
          <span className="machine-card__body">
            <span className="eyebrow">{l.embEyebrow}</span>
            <span className="machine-card__title">{l.embTitle}</span>
            <span className="machine-card__sub">{l.embText}</span>
            <ArrowRight className="machine-card__arrow" />
          </span>
        </Link>
      </div>

      {/* F-17: the home sewing machines have their own pages; the traditional machine replaces the two sample listings. */}
      <div className="container section section--tight">
        <Link href="/machines/traditional" className="machine-card machine-card--wide">
          <span className="machine-card__media machine-card__media--pending">
            <span>{l.noPhoto}</span>
          </span>
          <span className="machine-card__body">
            <span className="eyebrow">{l.tradEyebrow}</span>
            <span className="machine-card__title">{l.tradTitle}</span>
            <span className="machine-card__sub">{l.tradText}</span>
            <ArrowRight className="machine-card__arrow" />
          </span>
        </Link>
        <p className="link-row">
          <Link href="/machines/home-sewing" className="link-arrow">
            {l.compare}
          </Link>
        </p>
      </div>

      <section className="container section section--tight" aria-labelledby="before-choosing">
        <div className="guidance">
          <h2 id="before-choosing">{l.guideTitle}</h2>
          <p>{l.guideLede}</p>
          <ol className="guidance__steps prose-links">
            <li>
              <strong>{l.step1Title}</strong> {l.step1}
            </li>
            <li>
              <strong>{l.step2Title}</strong> {l.step2}
            </li>
            <li>
              <strong>{l.step3Title}</strong> {l.step3Pre}
              <Link href="/support">{l.step3Help}</Link>
              {l.step3Mid}
              <Link href="/locations">{l.step3Shops}</Link>
              {l.step3Post}
            </li>
          </ol>
        </div>
      </section>

      <section className="container section" aria-labelledby="range">
        <h2 id="range" className="visually-hidden">
          {l.rangeTitle}
        </h2>
        {products.length > 0 ? (
          locale === "en" ? (
            <ProductGrid items={products} headingLevel={3} />
          ) : (
            <>
              <p className="range-note">{l.rangeEnglish}</p>
              <div lang="en">
                <ProductGrid items={products} headingLevel={3} />
              </div>
            </>
          )
        ) : (
          <div className="empty-state">
            <h3>{l.emptyTitle}</h3>
            <p>{l.emptyText}</p>
            <Link href="/enquiry" className="btn btn--primary">
              {l.emptyCta}
            </Link>
          </div>
        )}
      </section>
    </>
  );
}

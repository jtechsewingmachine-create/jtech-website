import Link from "next/link";
import { seoFor, breadcrumbJsonLd } from "@/lib/seo";
import { getMessages } from "@/lib/i18n";
import { ShopIntro } from "@/components/ShopIntro";
import { Img } from "@/components/Img";
import { FocusOnHash } from "@/components/FocusOnHash";
import { ArrowRight, Check, Doc, Store, Video } from "@/components/Icons";
import { firstVisitSite, lookupShops } from "@/lib/shops";

const PATH = "/machines/embroidery";

export const metadata = seoFor(PATH);

/**
 * Embroidery machine (handoff screens `emb`, `details`, `demo`; D03).
 * Private quote only: no price, starting price, offer schema, cart or EMI anywhere on this page or in its
 * data. The hero is the owner's example photo (D-056), labelled as such, with a route to a video demo.
 * The Hubballi visit and the local-shop link appear only when the shop directory has a verified visit site or price shop (F-15); until then the visit card says it is not open and Jtech replies directly.
 */
type Props = { searchParams: Promise<{ shop?: string | string[] }> };

export default async function EmbroideryMachinePage({ searchParams }: Props) {
  const { shop } = await searchParams;
  const { t } = await getMessages();
  const e = t.emb;
  const [visit, priceShops] = await Promise.all([firstVisitSite(), lookupShops("", "price")]);
  const hasPriceShops = priceShops.status === "list" && priceShops.listings.length > 0;

  return (
    <>
      {/* A shop's QR or link (`?shop=CODE`, F-16): asks "Did this shop help you?"; nothing else changes. */}
      <ShopIntro code={shop} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd(PATH)) }} />

      <nav aria-label="Breadcrumb" className="container breadcrumb">
        <ol>
          <li>
            <Link href="/machines">{e.crumbMachines}</Link>
          </li>
          <li>
            <span aria-current="page">{e.crumb}</span>
          </li>
        </ol>
      </nav>

      <section className="container product-hero product-hero--photo" aria-labelledby="emb-title">
        <figure className="product-hero__media">
          <div className="art-frame art-frame--photo">
            <Img
              src="/images/embroidery-machine-front.webp"
              alt={e.photoAlt}
              width={1536}
              height={1152}
              sizes="(max-width: 64rem) 100vw, 560px"
              priority
            />
            <span className="media-tag" aria-hidden="true">
              {t.tags.photo}
            </span>
          </div>
          <figcaption>
            <strong>{e.photoCaption}</strong> {e.photoNote}
          </figcaption>
        </figure>

        <div className="product-hero__info">
          <p className="eyebrow">{e.eyebrow}</p>
          <h1 id="emb-title">{e.title}</h1>
          <p className="id-chip">{e.id}</p>
          <p className="product-hero__lede">{e.lede}</p>
          <div className="cta-stack">
            <Link href="/enquiry?intent=price&product=embroidery" className="btn btn--primary btn--lg">
              {e.price}
              <ArrowRight />
            </Link>
            <p className="cta-note">
              {e.priceNote}
              {hasPriceShops && (
                <>
                  {" "}
                  <Link href="/locations?need=price">{e.shopsLink}</Link>
                </>
              )}
            </p>
            <Link href="#demo" className="btn btn--outline btn--lg">
              <Video />
              {e.demo}
            </Link>
          </div>
          <p className="aside-note">{e.noPublicPrice}</p>
        </div>
      </section>

      <section className="container section steps-band" aria-labelledby="steps-title">
        <h2 id="steps-title">{e.stepsTitle}</h2>
        <ol className="steps">
          {e.steps.map((s, i) => (
            <li key={s}>
              <span className="steps__num" aria-hidden="true">
                {i + 1}
              </span>
              <p>{s}</p>
            </li>
          ))}
        </ol>
        <p className="callout">{e.india}</p>
      </section>

      <section className="section demo-section" aria-labelledby="demo">
        <div className="container">
          <FocusOnHash id="demo" />
          <h2 id="demo" tabIndex={-1}>
            {e.demoTitle}
          </h2>
          <p className="lede">{e.demoLede}</p>
          <ul className="option-cards" role="list">
            <li className="option-card">
              <span className="option-card__icon">
                <Video />
              </span>
              <h3>{e.video.title}</h3>
              <p>{e.video.text}</p>
              <Link href="/enquiry?intent=video&product=embroidery" className="btn btn--primary">
                {e.video.cta}
                <ArrowRight />
              </Link>
            </li>
            {visit ? (
              <li className="option-card">
                <span className="option-card__icon">
                  <Store />
                </span>
                <h3>{e.visit.titleAt.replace("{town}", () => visit.town)}</h3>
                <p>{e.visit.openText}</p>
                <Link
                  href={`/enquiry?intent=visit&product=embroidery&site=${encodeURIComponent(visit.code)}`}
                  className="btn btn--outline"
                >
                  {e.visit.cta}
                  <ArrowRight />
                </Link>
              </li>
            ) : (
              <li className="option-card option-card--off">
                <span className="option-card__icon">
                  <Store />
                </span>
                <h3>{e.visit.title}</h3>
                <p>{e.visit.text}</p>
                <p className="option-card__alt">{e.visit.alt}</p>
              </li>
            )}
          </ul>
          <p className="wait-note">{e.waitNote}</p>
          <div className="design-note">
            <h3>{e.design.title}</h3>
            <p>{e.design.text}</p>
          </div>
        </div>
      </section>

      <section className="container section checklist-section" aria-labelledby="included">
        <FocusOnHash id="included" />
        <div className="checklist-section__head">
          <span className="checklist-section__icon">
            <Doc />
          </span>
          <div>
            <h2 id="included" tabIndex={-1}>
              {e.checkTitle}
            </h2>
            <p className="lede">{e.checkLede}</p>
          </div>
        </div>
        <ul className="checklist" role="list">
          {e.checks.map((c) => (
            <li key={c.title}>
              <Check />
              <div>
                <h3>{c.title}</h3>
                <p>{c.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="link-row">
          <Link href="/enquiry?intent=price&product=embroidery" className="btn btn--primary">
            {e.checkAsk}
            <ArrowRight />
          </Link>
          <Link href="#emb-title" className="link-arrow">
            {e.checkBack}
          </Link>
        </div>
      </section>
    </>
  );
}

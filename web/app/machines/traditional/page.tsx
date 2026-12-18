import Link from "next/link";
import { seoFor, breadcrumbJsonLd } from "@/lib/seo";
import { getMessages } from "@/lib/i18n";
import { helpHref, VARIANTS } from "@/lib/help";
import { FocusOnHash } from "@/components/FocusOnHash";
import { ArrowRight, Store } from "@/components/Icons";

const PATH = "/machines/traditional";

export const metadata = seoFor(PATH);

/**
 * Traditional black sewing machine (handoff screen `set`; flow_house; Q07; F-17). Machine head alone vs a full
 * set with a Jtech table and stand, kept as the variant on every request and shop search. A motor, pedal, belt,
 * accessories and installation are separate unless confirmed in writing. No model list, photo, price or
 * specification until the owner confirms them (PENDING P-15). Successor of /machines/demo-model-2 and -3 (301).
 */
export default async function TraditionalPage() {
  const { t } = await getMessages();
  const d = t.trad;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd(PATH)) }} />
      <nav aria-label="Breadcrumb" className="container breadcrumb">
        <ol>
          <li>
            <Link href="/machines">{t.emb.crumbMachines}</Link>
          </li>
          <li>
            <Link href="/machines/home-sewing">{t.homeSew.crumb}</Link>
          </li>
          <li>
            <span aria-current="page">{d.crumb}</span>
          </li>
        </ol>
      </nav>

      <section className="container section page-intro" aria-labelledby="trad-title">
        <h1 id="trad-title">{d.title}</h1>
        <p className="lede">{d.lede}</p>
      </section>

      <section className="container section section--tight" aria-labelledby="choose">
        <FocusOnHash id="choose" />
        <h2 id="choose" tabIndex={-1}>
          {d.question}
        </h2>
        <ul className="variant-cards" role="list">
          {VARIANTS.map((v) => {
            const o = d[v];
            return (
              <li key={v} className="variant-card" id={`variant-${v}`}>
                <h3>{o.title}</h3>
                <p className="variant-card__for">{o.for}</p>
                <dl className="variant-card__inc">
                  <dt>{d.incLabel}</dt>
                  <dd>{o.inc}</dd>
                </dl>
                <p className="small">{o.note}</p>
                <div className="variant-card__actions">
                  <Link href={helpHref({ topic: "household", product: "traditional", variant: v })} className="btn btn--primary">
                    {d.ask}
                    <span className="visually-hidden"> · {o.title}</span>
                    <ArrowRight />
                  </Link>
                  <Link href={`/locations?need=home&product=traditional&variant=${v}`} className="btn btn--outline">
                    <Store />
                    {d.shop}
                    <span className="visually-hidden"> · {o.title}</span>
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="band band--light" aria-labelledby="separate">
        <div className="container detail-cols">
          <div>
            <h2 id="separate">{d.sepTitle}</h2>
            <p>{d.sepText}</p>
          </div>
          <div>
            <h2 className="h-small">{d.factsTitle}</h2>
            <dl className="facts">
              {d.facts.map((label) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd className="pending">{d.awaiting}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="container section section--tight" aria-labelledby="other">
        <h2 id="other" className="h-small">
          {d.otherTitle}
        </h2>
        <p className="link-row">
          <Link href="/machines/stylish-stitcher" className="link-arrow">
            {d.white}
          </Link>
          <Link href="/machines/home-sewing" className="link-arrow">
            {d.all}
          </Link>
        </p>
      </section>
    </>
  );
}

import Link from "next/link";
import { seoFor } from "@/lib/seo";
import { getMessages } from "@/lib/i18n";
import { HELP_PRODUCTS, helpHref, isHelpProduct, topicsFor } from "@/lib/help";
import { site } from "@/lib/site.config";
import { ContactFallback } from "@/components/ContactFallback";
import { FocusOnHash } from "@/components/FocusOnHash";
import { ArrowRight } from "@/components/Icons";

const PATH = "/support";

export const metadata = seoFor(PATH);

type Props = { searchParams: Promise<{ model?: string | string[] }> };

const MODELS = [...HELP_PRODUCTS, "unsure"] as const;

/**
 * Machine help (handoff screens `care`, `lessons`, `repair`, `supply`, `design`, `help`; F-17). A model picker
 * with "I'm not sure", then tasks that each open a private help request to Jtech with the task and machine
 * kept. No published setup or repair instructions, no serial number, no fee or warranty promise (Q12–Q14).
 * Old deep links keep working: `/support`, `/support#contact`.
 */
export default async function SupportPage({ searchParams }: Props) {
  const raw = (await searchParams).model;
  const m = Array.isArray(raw) ? raw[0] : raw;
  const product = isHelpProduct(m) ? m : undefined;
  const chosen = product ?? (m === "unsure" ? "unsure" : undefined);
  const { t } = await getMessages();
  const c = t.care;

  return (
    <>
      <section className="container section page-intro">
        <h1>{c.title}</h1>
        <p className="lede">{c.lede}</p>
      </section>

      <section className="container section section--tight" aria-labelledby="model-q">
        <h2 id="model-q">{c.modelQ}</h2>
        <p className="small">{c.modelNote}</p>
        <ul className="model-picker" role="list">
          {MODELS.map((id) => (
            <li key={id}>
              <Link
                href={`/support?model=${id}#tasks`}
                className="model-chip"
                aria-current={chosen === id ? "true" : undefined}
                scroll={false}
              >
                {c.models[id]}
                {chosen === id && <span className="visually-hidden"> ({c.selected})</span>}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="container section section--tight" aria-labelledby="tasks">
        <FocusOnHash id="tasks" />
        <h2 id="tasks" tabIndex={-1}>
          {c.tasksTitle}
        </h2>
        <ul className="route-grid help-tasks">
          {topicsFor(product).map((topic) => {
            const task = c.tasks[topic as keyof typeof c.tasks];
            return (
              <li key={topic}>
                <h3>{task.title}</h3>
                <p>{task.text}</p>
                {task.note && <p className="small help-tasks__note">{task.note}</p>}
                <Link href={helpHref({ topic, ...(product ? { product } : {}) })} className="link-arrow">
                  {task.cta}
                </Link>
                {topic === "design" && (
                  <Link href="/embroidery-work" className="req-link">
                    {c.fabric}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="band band--light" aria-labelledby="info">
        <div className="container detail-cols">
          <div>
            <h2 id="info">{c.infoTitle}</h2>
            <dl className="facts">
              {c.info.map((label) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd className="pending">{c.awaiting}</dd>
                </div>
              ))}
            </dl>
            <p>{c.infoNote}</p>
          </div>
          <div className="help-other">
            <h2 className="h-small">{c.buyTitle}</h2>
            <p className="link-row">
              <Link href="/machines/home-sewing" className="link-arrow">
                {c.buyHome}
              </Link>
              <Link href="/machines/embroidery" className="link-arrow">
                {c.buyEmb}
              </Link>
            </p>
            <h2 className="h-small">{c.tradeTitle}</h2>
            <Link href="/enquiry?intent=trade" className="btn btn--outline">
              {c.tradeCta}
              <ArrowRight />
            </Link>
          </div>
        </div>
      </section>

      {/* `/support#contact` was a published deep link (F-06): it still lands on a way to reach a person. */}
      <section className="container section help-contact" id="contact" tabIndex={-1} aria-label={t.req.contact.title}>
        <FocusOnHash id="contact" />
        <ContactFallback t={{ ...t.req.contact, note: t.helpReq.contactNote }} {...site.contact} />
      </section>
    </>
  );
}

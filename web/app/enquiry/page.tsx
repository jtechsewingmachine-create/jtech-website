import Link from "next/link";
import { seoFor } from "@/lib/seo";
import { products, productBySlug } from "@/lib/products";
import { isIntent } from "@/lib/enquiry";
import { isSalesIntent, type SalesIntent } from "@/lib/request";
import { getMessages } from "@/lib/i18n";
import { EnquiryForm } from "@/components/EnquiryForm";
import { EnglishOnly } from "@/components/EnglishOnly";
import { RequestComposer } from "@/components/RequestComposer";
import { ContactFallback } from "@/components/ContactFallback";
import { site } from "@/lib/site.config";
import { namedShop, revisionOf, visitSite, type Listing } from "@/lib/shops";
import type { ShopChoice } from "@/lib/request";
import { helpContext, helpHref, isHelpProduct, topicsFor, type HelpContext, type HelpProduct } from "@/lib/help";

const PATH = "/enquiry";

export const metadata = seoFor(PATH);

type Props = {
  searchParams: Promise<{
    model?: string | string[];
    intent?: string | string[];
    product?: string | string[];
    place?: string | string[];
    site?: string | string[];
    recipient?: string | string[];
    topic?: string | string[];
    variant?: string | string[];
  }>;
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * One URL, two forms (CH-002 route map):
 * - `?intent=price|video|visit&product=embroidery` → the request form v2 (F-14): edit → review → receipt, in
 *   English or Kannada, sent with the Request API v2 (D-046).
 * - `?intent=help&topic=…[&product=…][&variant=…]` → the same form as a help request (F-17): owner help and
 *   household questions, always to Jtech. Without a valid topic it asks what the visitor needs.
 * - every other link (`intent=product|support|trade|general`, `?model=`) → the legacy enquiry form, kept
 *   working and marked English (D-055: old links keep their intent).
 */
/* `&place=` pre-fills the town from the shop search (F-15); `intent=visit&site=CODE` needs a verified visit site. */
export default async function EnquiryPage({ searchParams }: Props) {
  const q = await searchParams;
  const rawIntent = first(q.intent);
  if (rawIntent === "help") {
    const place = first(q.place).trim().slice(0, 55);
    const help = helpContext({ topic: first(q.topic), product: first(q.product), variant: first(q.variant) });
    const product = first(q.product);
    return help ? <HelpRequestPage help={help} place={place} /> : <HelpPicker product={isHelpProduct(product) ? product : undefined} place={place} />;
  }
  if (first(q.product) === "embroidery" && isSalesIntent(rawIntent)) {
    // A town carried from the shop search (Q05). Only a plausible length; the form validates it like any typing.
    const place = first(q.place).trim().slice(0, 55);
    if (rawIntent === "price") {
      // F-16: a named shop chosen from the list, re-checked here (and again at every send by the proxy).
      const named = await namedShop(first(q.recipient).slice(0, 24).toUpperCase()); // same public code in any case, like ?shop=
      const choice = named ? { code: named.code, name: named.name, town: named.town, revision: revisionOf(named) } : undefined;
      // UI-1: a shop link that no longer works says so, without naming anything from the URL.
      return <RequestPage intent="price" place={place} shopChoice={choice} shopOff={!choice && first(q.recipient) !== ""} />;
    }
    if (rawIntent !== "visit") return <RequestPage intent={rawIntent} place={place} />;
    // Visits only for a verified visit site; otherwise say so and offer a video demo (handoff "Demo").
    const visit = await visitSite(first(q.site).slice(0, 40));
    return visit ? <RequestPage intent="visit" site={visit} place={place} /> : <RequestPage intent="video" visitOff place={place} />;
  }

  // Untrusted query values: keep only known slugs and intents.
  const product = productBySlug(first(q.model));
  const intent = isIntent(rawIntent) ? rawIntent : product ? "product" : "";

  return (
    <EnglishOnly>
      <section className="container section enquiry">
        <div className="enquiry__intro">
          <h1>
            Contact <span className="accent">Jtech</span>
          </h1>
          <p className="lede">Ask about machines, trade enquiries or support.</p>
          <div className="enquiry__summary">
            <h2 className="h-small">About your enquiry</h2>
            {product ? (
              <p>
                You are asking about the <strong>{product.name}</strong> (demo listing). You can change the
                machine in the form, or <Link href="/machines">browse all machines</Link>.
              </p>
            ) : (
              <p>
                You can ask a general or trade question without choosing a machine. To ask about a specific
                machine, choose it in the form or <Link href="/machines">browse machines</Link>.
              </p>
            )}
            <p className="small">
              Asking is not an order and no payment is taken. Response times are not yet confirmed.
            </p>
          </div>
        </div>
        <EnquiryForm
          models={products.map((p) => ({ slug: p.slug, name: p.name }))}
          initial={{ intent, model: product?.slug ?? "" }}
        />
      </section>
    </EnglishOnly>
  );
}

async function RequestPage({
  intent,
  place = "",
  site: where,
  visitOff,
  shopOff,
  shopChoice,
}: {
  intent: SalesIntent;
  place?: string;
  site?: Listing;
  visitOff?: boolean;
  shopOff?: boolean;
  shopChoice?: ShopChoice;
}) {
  const { locale, t } = await getMessages();
  const r = t.req;
  return (
    <>
      <nav aria-label="Breadcrumb" className="container breadcrumb">
        <ol>
          <li>
            <Link href="/machines">{t.emb.crumbMachines}</Link>
          </li>
          <li>
            <Link href="/machines/embroidery">{t.emb.crumb}</Link>
          </li>
          <li>
            <span aria-current="page">{r.crumb}</span>
          </li>
        </ol>
      </nav>
      <section className="container request" aria-labelledby="req-title">
        <div className="request__intro">
          <h1 id="req-title">{r.titles[intent]}</h1>
          <p className="request__lede">{r.ledes[intent]}</p>
          {visitOff && (
            <p className="req-note" role="note">
              {r.visitOff}
            </p>
          )}
          {shopOff && (
            <p className="req-note" role="note">
              {r.shopOff}
            </p>
          )}
          <dl className="req-context">
            <div>
              <dt>{r.about}</dt>
              <dd>
                {t.emb.title}
                <span className="req-context__sub">{t.emb.id}</span>
              </dd>
            </div>
            {/* A shop choice gets its own full row so the longer text doesn't leave the row ragged (UI-3). */}
            <div className={shopChoice ? "req-context__wide" : undefined}>
              <dt>{r.replyBy}</dt>
              <dd>{shopChoice ? r.replyEither.replace("{shop}", () => shopChoice.name) : r.jtech}</dd>
            </div>
            {/* Last, so on phones it takes its own full row under About / Who will reply (UI-4). */}
            {where && (
              <div className="req-context__wide">
                <dt>{r.where}</dt>
                <dd>{whereText(where)}</dd>
              </div>
            )}
          </dl>
        </div>
        <RequestComposer
          intent={intent}
          locale={locale}
          t={r}
          machine={t.emb.title}
          where={where ? whereText(where) : undefined}
          initialPlace={place}
          shopChoice={shopChoice}
        />
        {/* After the form on phones; under the intro on desktop (grid placement in globals.css). */}
        <ContactFallback t={r.contact} {...site.contact} />
      </section>
    </>
  );
}

const whereText = (l: Listing) => `${l.name}, ${l.area ? `${l.area}, ` : ""}${l.town}`;

/** A help request (F-17): the task, the machine if known, and the shared form. Always answered by Jtech. */
async function HelpRequestPage({ help, place }: { help: HelpContext; place: string }) {
  const { locale, t } = await getMessages();
  const r = t.req;
  const h = t.helpReq;
  const machine = `${h.machines[help.product ?? "unsure"]}${help.variant ? ` · ${h.variants[help.variant]}` : ""}`;
  const household = help.topic === "household";
  // "Change task or machine" goes back to where the choice was made, keeping the machine (handoff: let everyone correct the inferred task).
  const change = household
    ? help.product === "traditional"
      ? "/machines/traditional"
      : "/machines/home-sewing"
    : `/support${help.product ? `?model=${help.product}` : ""}#tasks`;
  return (
    <>
      <nav aria-label="Breadcrumb" className="container breadcrumb">
        <ol>
          {household ? (
            <>
              <li>
                <Link href="/machines">{t.emb.crumbMachines}</Link>
              </li>
              <li>
                <Link href="/machines/home-sewing">{t.homeSew.crumb}</Link>
              </li>
            </>
          ) : (
            <li>
              <Link href="/support">{h.crumb}</Link>
            </li>
          )}
          <li>
            <span aria-current="page">{r.crumb}</span>
          </li>
        </ol>
      </nav>
      <section className="container request" aria-labelledby="req-title">
        <div className="request__intro">
          <h1 id="req-title">{h.titles[help.topic]}</h1>
          <p className="request__lede">{h.ledes[help.topic]}</p>
          <dl className="req-context">
            <div>
              <dt>{r.about}</dt>
              <dd>
                {machine}
                <Link href={change} className="req-context__sub req-link">
                  {h.change}
                </Link>
              </dd>
            </div>
            <div>
              <dt>{r.replyBy}</dt>
              <dd>{r.jtech}</dd>
            </div>
          </dl>
        </div>
        <RequestComposer intent="help" locale={locale} t={r} machine={machine} initialPlace={place} help={help} h={h} />
        <ContactFallback t={{ ...r.contact, note: h.contactNote }} {...site.contact} />
      </section>
    </>
  );
}

/** `intent=help` without a valid task: ask what the visitor needs instead of guessing (handoff "Generic help"). */
async function HelpPicker({ product, place }: { product?: HelpProduct; place: string }) {
  const { t } = await getMessages();
  const h = t.helpReq;
  const c = t.care;
  return (
    <>
      <nav aria-label="Breadcrumb" className="container breadcrumb">
        <ol>
          <li>
            <Link href="/support">{h.crumb}</Link>
          </li>
          <li>
            <span aria-current="page">{t.req.crumb}</span>
          </li>
        </ol>
      </nav>
      <section className="container section help-pick" aria-labelledby="pick-title">
        <h1 id="pick-title">{h.titles.other}</h1>
        <h2 className="h-small">{h.pick}</h2>
        <ul className="help-pick__list" role="list">
          {topicsFor(product).map((topic) => (
            <li key={topic}>
              <Link href={helpHref({ topic, ...(product ? { product } : {}) }, place || undefined)} className="task-row">
                <span className="task-row__text">
                  <span className="task-row__title">{c.tasks[topic as keyof typeof c.tasks].title}</span>
                  <span className="task-row__sub">{c.tasks[topic as keyof typeof c.tasks].text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

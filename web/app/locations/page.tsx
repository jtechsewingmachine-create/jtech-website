import Link from "next/link";
import { seoFor } from "@/lib/seo";
import { getMessages } from "@/lib/i18n";
import type { Messages } from "@/lib/messages";
import { CAPABILITIES, isCapability, isVisitSite, lookupShops, namedShopsOn, type Capability, type Listing } from "@/lib/shops";
import { FocusOnHash } from "@/components/FocusOnHash";
import { helpContext, helpHref, type HelpContext, type HelpTopic } from "@/lib/help";
import { ArrowRight, Pin } from "@/components/Icons";

const PATH = "/locations";

export const metadata = seoFor(PATH);

type Props = {
  searchParams: Promise<{ place?: string | string[]; need?: string | string[]; product?: string | string[]; variant?: string | string[] }>;
};
/** The machine (and variant) chosen before the shop search, carried into every request from here (F-17, Q07, Q15). */
type Carry = Omit<HelpContext, "topic">;
type T = Messages["shops"];

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Request links. The town travels with the visitor into the request (Q05), never their phone. */
const withPlace = (href: string, place?: string) => (place ? `${href}&place=${encodeURIComponent(place)}` : href);
const PRICE = "/enquiry?intent=price&product=embroidery";
const VIDEO = "/enquiry?intent=video&product=embroidery";
const HELP_CAPS: Capability[] = ["home", "repair", "supplies", "training"];
/** A shop's help capability opens a Jtech help request for that task (F-17; F-15 CR-2), never a sales request. */
const CAP_TOPIC: Partial<Record<Capability, HelpTopic>> = { home: "household", repair: "repair", supplies: "supply", training: "lessons" };
const helpFor = (cap: Capability, carry: Carry, place?: string) => helpHref({ topic: CAP_TOPIC[cap] ?? "other", ...carry }, place);
/** Query string that keeps the chosen machine on links that stay on this page. */
/** "&product=…&variant=…" to append after an existing query; both values are already validated enums. */
const carryQs = (c: Carry) => `${c.product ? `&product=${c.product}` : ""}${c.variant ? `&variant=${c.variant}` : ""}`;
/** /locations with only the carried machine, for a fresh search. */
const carryHref = (c: Carry) => {
  const q = carryQs(c);
  return q ? `/locations?${q.slice(1)}` : "/locations";
};

/**
 * Find a shop (handoff screens `shops`, `map`, `away`; F-15). A readable list first, a town or PIN
 * search that works without JavaScript or GPS, and separate states for "no confirmed shop here" and
 * "the list could not load". The map stays off: no listing has verified coordinates yet.
 */
export default async function LocationsPage({ searchParams }: Props) {
  const q = await searchParams;
  const { t: all } = await getMessages();
  const t = all.shops;
  const query = first(q.place).slice(0, 80);
  const rawNeed = first(q.need);
  const need: Capability | null = isCapability(rawNeed) ? rawNeed : null;
  const result = await lookupShops(query, need);
  const picked = helpContext({ topic: "other", product: first(q.product), variant: first(q.variant) });
  const carry: Carry = { product: picked?.product, variant: picked?.variant };
  const h = all.helpReq;
  const invalid = result.status === "invalid";

  return (
    <>
      <section className="container shops" aria-labelledby="shops-title">
        <div className="shops__intro">
          <h1 id="shops-title">{t.title}</h1>
          <p className="lede">{t.lede}</p>
          {carry.product && (
            <p className="shops__for">
              {t.forMachine.replace(
                "{machine}",
                () => `${h.machines[carry.product!]}${carry.variant ? ` · ${h.variants[carry.variant]}` : ""}`,
              )}
            </p>
          )}
        </div>

        {/* GET form: works without JavaScript and keeps the search in the URL; #results moves focus to the answer. */}
        <form className="shop-search" action="/locations#results" method="get" role="search" aria-label={t.title}>
          <div className={`field${invalid ? " field--error" : ""}`}>
            <label htmlFor="shop-place">{t.placeLabel}</label>
            <p className="field__hint" id="shop-place-hint">
              {t.placeHint}
            </p>
            {invalid && (
              <p className="field__error" id="shop-place-error">
                {t.invalid}
              </p>
            )}
            <input
              id="shop-place"
              name="place"
              type="text"
              defaultValue={query}
              autoComplete="address-level2"
              maxLength={80}
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? "shop-place-hint shop-place-error" : "shop-place-hint"}
            />
          </div>
          <div className="field">
            <label htmlFor="shop-need">{t.needLabel}</label>
            <select id="shop-need" name="need" defaultValue={need ?? ""}>
              <option value="">{t.needs.all}</option>
              {CAPABILITIES.map((c) => (
                <option key={c} value={c}>
                  {t.needs[c]}
                </option>
              ))}
            </select>
          </div>
          {carry.product && <input type="hidden" name="product" value={carry.product} />}
          {carry.variant && <input type="hidden" name="variant" value={carry.variant} />}
          <div className="shop-search__actions">
            <button type="submit" className="btn btn--primary">
              {t.search}
            </button>
            {(query || need) && (
              <Link href={carryHref(carry)} className="req-link">
                {t.allAreas}
              </Link>
            )}
          </div>
        </form>

        {/* An invalid entry is explained once, at the field (UI-1); there are no results to show. */}
        {!invalid && (
          <section className="shop-results" aria-labelledby="results">
            <FocusOnHash id="results" />
            <h2 id="results" tabIndex={-1}>
              {t.resultsTitle}
            </h2>
            <Results t={t} result={result} need={need} carry={carry} />
          </section>
        )}
      </section>
    </>
  );
}

function Results({ t, result, need, carry }: { t: T; result: Awaited<ReturnType<typeof lookupShops>>; need: Capability | null; carry: Carry }) {
  switch (result.status) {
    case "invalid":
      return null;
    case "failed":
      return (
        <div className="shop-state shop-state--failed" role="alert">
          <h3>{t.failedTitle}</h3>
          <p>{t.failedText}</p>
          <div className="link-row">
            <Link
              href={`/locations?place=${encodeURIComponent(result.query)}${need ? `&need=${need}` : ""}${carryQs(carry)}#results`}
              className="btn btn--primary"
            >
              {t.retry}
            </Link>
            <DirectLinks t={t} need={need} carry={carry} />
          </div>
        </div>
      );
    case "none":
      return (
        <>
          <p className="shop-status" role="status">
            {t.searched.replace("{place}", () => result.place)}
          </p>
          <div className="shop-state">
            <h3>{result.inTown ? t.noneNeedTitle : t.noneTitle}</h3>
            <p>{t.noneText}</p>
            {result.inTown > 0 && (
              <p>
                <Link href={`/locations?place=${encodeURIComponent(result.query)}${carryQs(carry)}#results`} className="req-link">
                  {(result.inTown === 1 ? t.seeOneHere : t.seeAllHere)
                    .replace("{n}", () => String(result.inTown))
                    .replace("{place}", () => result.place)}
                </Link>
              </p>
            )}
            <div className="link-row">
              <DirectLinks t={t} need={need} carry={carry} place={result.place} primary />
              <a href="#shop-place" className="req-link">
                {t.changeTown}
              </a>
            </div>
            <p className="small">{t.noneNote}</p>
          </div>
          <FocusOnHash id="shop-place" />
        </>
      );
    case "list":
    case "match": {
      const { listings } = result;
      const place = result.status === "match" ? result.place : undefined;
      if (!listings.length) {
        return (
          <div className="shop-state">
            <h3>{need ? t.emptyNeedTitle : t.emptyTitle}</h3>
            <p>{t.emptyText}</p>
            <div className="link-row">
              <DirectLinks t={t} need={need} carry={carry} primary />
            </div>
          </div>
        );
      }
      const count = listings.length === 1 ? t.countOne : t.countMany.replace("{n}", () => String(listings.length));
      return (
        <>
          <p className="shop-status" role="status">
            {place ? `${t.searched.replace("{place}", () => place)} · ${count}` : count}
          </p>
          <ul className="shop-list" role="list">
            {listings.map((l) => (
              <ShopCard key={l.code} t={t} l={l} need={need} carry={carry} named={namedShopsOn()} />
            ))}
          </ul>
          <aside className="shop-direct" aria-labelledby="shop-direct-title">
            <h3 id="shop-direct-title">{t.directTitle}</h3>
            <p>{t.directText}</p>
            <div className="link-row">
              <DirectLinks t={t} need={need} carry={carry} place={place} />
            </div>
          </aside>
        </>
      );
    }
  }
}

/** Direct routes to Jtech, led by what the visitor asked for (a sewing-machine visitor is not sent to an embroidery quote). */
function DirectLinks({ t, need, carry, place, primary }: { t: T; need: Capability | null; carry: Carry; place?: string; primary?: boolean }) {
  const sales = !need || need === "price" || need === "demo";
  const cls = (lead: boolean) => (primary && lead ? "btn btn--primary" : "btn btn--outline");
  if (!sales) {
    return (
      <Link href={helpFor(need, carry, place)} className={cls(true)}>
        {t.askHelp}
      </Link>
    );
  }
  const videoFirst = need === "demo";
  const price = (
    <Link key="p" href={withPlace(PRICE, place)} className={cls(!videoFirst)}>
      {t.askPrice}
    </Link>
  );
  const video = (
    <Link key="v" href={withPlace(VIDEO, place)} className={cls(videoFirst)}>
      {t.askVideo}
    </Link>
  );
  return <>{videoFirst ? [video, price] : [price, video]}</>;
}

function ShopCard({ t, l, need, carry, named }: { t: T; l: Listing; need: Capability | null; carry: Carry; named: boolean }) {
  const actions: { key: string; cap: Capability; href: string; label: string }[] = [];
  // F-16 (NAMED_SHOPS on): a shop that agreed to receive named requests can reply itself, with the buyer's permission.
  if (named && l.named && l.capabilities.includes("price"))
    actions.push({
      key: "shop-price",
      cap: "price",
      href: `${withPlace(PRICE, l.town)}&recipient=${encodeURIComponent(l.code)}`,
      label: t.askShopPrice,
    });
  if (l.capabilities.includes("price")) actions.push({ key: "price", cap: "price", href: withPlace(PRICE, l.town), label: t.askPrice });
  if (isVisitSite(l))
    actions.push({ key: "visit", cap: "demo", href: `/enquiry?intent=visit&product=embroidery&site=${encodeURIComponent(l.code)}`, label: t.askVisit });
  const helpCaps = l.capabilities.filter((c) => HELP_CAPS.includes(c));
  if (helpCaps.length) {
    const cap = need && helpCaps.includes(need) ? need : helpCaps[0];
    actions.push({ key: "help", cap, href: helpFor(cap, carry, l.town), label: t.askCap[cap as keyof T["askCap"]] });
  }
  // The action for what the visitor asked for comes first (stable sort keeps the rest in order).
  if (need) actions.sort((a, b) => Number(a.cap !== need) - Number(b.cap !== need));

  return (
    <li className="shop-card">
      <h3>{l.name}</h3>
      <p className="shop-card__place">
        <Pin />
        {l.area ? `${l.area}, ${l.town}` : l.town}
      </p>
      {l.address && <p className="shop-card__address">{l.address}</p>}
      <p className="shop-card__caps-label">{t.capsLabel}</p>
      <ul className="cap-list" role="list">
        {l.capabilities.map((c) => (
          <li key={c} className={c === need ? "cap cap--match" : "cap"}>
            {t.caps[c]}
          </li>
        ))}
      </ul>
      <p className="shop-card__note">{t.confirm}</p>
      <p className="shop-card__checked">{t.checked.replace("{date}", () => l.checked)}</p>
      <div className="shop-card__actions">
        {actions.map((a, i) => (
          <Link key={a.key} href={a.href} className={i === 0 ? "btn btn--primary" : "btn btn--outline"}>
            {a.label}
            <span className="visually-hidden"> · {l.name}</span>
            {i === 0 && <ArrowRight />}
          </Link>
        ))}
      </div>
    </li>
  );
}

import Link from "next/link";
import { seoFor } from "@/lib/seo";
import { getMessages } from "@/lib/i18n";
import { isWorkMode, lookupMakers, WORK_MODES } from "@/lib/makers";
import { FocusOnHash } from "@/components/FocusOnHash";
import { ArrowRight, Needle } from "@/components/Icons";

const PATH = "/embroidery-work";

export const metadata = seoFor(PATH);

type Props = { searchParams: Promise<{ place?: string | string[]; for?: string | string[] }> };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * Get embroidery done (handoff screens `local`, `maker`, `none`; flow_local, flow_other; Q10; F-17).
 * One directory for "My garment" and "Extra shop orders", searched by town or PIN with a GET form that works
 * without JavaScript and keeps the use case and the search in the URL. Nobody has opted in yet (P-15), so a
 * search says so plainly, offers another place, and never substitutes a machine seller. A machine-ready design
 * file is a different request and goes to machine help. "Buy a machine" stays a separate route.
 */
export default async function EmbroideryWorkPage({ searchParams }: Props) {
  const q = await searchParams;
  const { t } = await getMessages();
  const w = t.work;
  const s = t.workSearch;
  const rawMode = first(q.for);
  const mode = isWorkMode(rawMode) ? rawMode : "garment";
  const result = lookupMakers(first(q.place).slice(0, 80));
  const invalid = result.status === "invalid";

  return (
    <section className="container section work" aria-labelledby="work-title">
      <div className="work__head">
        <span className="work__icon">
          <Needle />
        </span>
        <h1 id="work-title">{w.h1}</h1>
        <p className="lede">{w.lede}</p>
      </div>

      <form className="shop-search work-search" action="/embroidery-work#work-results" method="get" role="search" aria-label={w.h1}>
        <fieldset className="field choice">
          <legend>{s.modeLegend}</legend>
          <div className="choice__options">
            {WORK_MODES.map((m) => (
              <label key={m} className="choice__option" htmlFor={`work-for-${m}`}>
                <input id={`work-for-${m}`} type="radio" name="for" value={m} defaultChecked={mode === m} />
                <span>
                  {s.modes[m]}
                  <small>{s.modeHints[m]}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className={`field${invalid ? " field--error" : ""}`}>
          <label htmlFor="work-place">{s.placeLabel}</label>
          <p className="field__hint" id="work-place-hint">
            {s.placeHint}
          </p>
          {invalid && (
            <p className="field__error" id="work-place-error">
              {s.invalid}
            </p>
          )}
          <input
            id="work-place"
            name="place"
            type="text"
            defaultValue={result.status === "empty" ? "" : result.query}
            autoComplete="address-level2"
            maxLength={80}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? "work-place-hint work-place-error" : "work-place-hint"}
          />
        </div>
        <div className="shop-search__actions">
          <button type="submit" className="btn btn--primary">
            {s.search}
          </button>
        </div>
      </form>
      <FocusOnHash id="work-place" />

      {result.status === "none" ? (
        <section className="shop-results" aria-labelledby="work-results">
          <FocusOnHash id="work-results" />
          <h2 id="work-results" tabIndex={-1}>
            {s.noneTitle.replace("{place}", () => result.place)}
          </h2>
          <div className="shop-state">
            <p>{s.noneText}</p>
            <div className="link-row">
              <a href="#work-place" className="btn btn--outline">
                {s.tryOther}
              </a>
            </div>
          </div>
        </section>
      ) : (
        !invalid && (
          <div className="empty-panel" role="status">
            <p className="empty-panel__title">{w.empty}</p>
            <p>{w.emptyNote}</p>
          </div>
        )
      )}

      <div className="split-cards">
        <div className="split-card">
          <h2>{s.designTitle}</h2>
          <p>{s.designText}</p>
          <Link href="/support?model=embroidery#tasks" className="link-arrow">
            {s.designCta}
          </Link>
        </div>
        <div className="split-card">
          <h2>{w.ownTitle}</h2>
          <p>{w.ownText}</p>
          <Link href="/machines/embroidery" className="link-arrow">
            {w.ownCta}
          </Link>
        </div>
        <div className="split-card">
          <h2>{w.listTitle}</h2>
          <p>{w.listText}</p>
          <Link href="/enquiry?intent=general" className="btn btn--outline">
            {w.listCta}
            <ArrowRight />
          </Link>
        </div>
      </div>
    </section>
  );
}

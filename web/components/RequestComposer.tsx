"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n";
import type { Messages } from "@/lib/messages";
import { helpScope, NOTE_MAX, type HelpContext } from "@/lib/help";
import { focusField } from "@/lib/focusField";
import {
  buildPayload,
  EMPTY_DRAFT,
  formatMobile,
  introText,
  loadIntro,
  loadStored,
  shareKey,
  saveIntro,
  newAttemptKey,
  saveStored,
  sendRequest,
  validateDraft,
  type Draft,
  type Field,
  type FieldErrors,
  type Receipt,
  type RequestIntent,
  type ShopChoice,
  type Stored,
} from "@/lib/request";

type T = Messages["req"];
type Step = Stored["step"];
type Notice = "" | "throttled" | "conflict" | "other" | "failed" | "changed";

const EMPTY = EMPTY_DRAFT;
const FIELD_ORDER: Field[] = ["place", "phone", "reply", "note", "shop", "share"];
const FIELD_ID: Record<Field, string> = {
  place: "req-place",
  phone: "req-phone",
  reply: "req-reply-call",
  shop: "req-shop",
  share: "req-share",
  note: "req-note",
};
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);

/** Adds `resume=1` to this page's URL (never any typed value), so a reload or language switch restores the draft. */
function markResume() {
  const u = new URL(window.location.href);
  if (u.searchParams.get("resume") === "1") return;
  u.searchParams.set("resume", "1");
  window.history.replaceState(null, "", u);
}

/**
 * Shared request form (handoff UX "Form", "Check and edit", "Submission", "Receipt"): edit → review →
 * send → receipt on one URL. One attempt key per reviewed draft; an unanswered send is resolved by
 * resending that same attempt before anything can change (C07–C09).
 */
export function RequestComposer({
  intent,
  locale,
  t,
  machine,
  where,
  initialPlace = "",
  shopChoice,
  help,
  h,
}: {
  intent: RequestIntent;
  locale: Locale;
  t: T;
  machine: string;
  /** Visit requests: the verified site, shown on the review. */
  where?: string;
  /** A town carried from the shop search (F-15). Used only when no draft is restored. */
  initialPlace?: string;
  /** A named shop the visitor chose (F-16, NAMED_SHOPS on); confirmed by the server for this page. */
  shopChoice?: ShopChoice;
  /** Help requests (F-17): the task, and the machine and variant if known. The page validated them. */
  help?: HelpContext;
  /** Help request wording; required with `help`. */
  h?: Messages["helpReq"];
}) {
  // A draft belongs to one page: the sales intent, or this task for this machine (F-17).
  const scope = help ? helpScope(help) : intent;
  const router = useRouter();
  const [step, setStep] = useState<Step>("edit");
  const [draft, setDraft] = useState<Draft>({
    ...EMPTY,
    place: initialPlace,
    to: shopChoice ? "shop" : "jtech",
    shareFor: shopChoice ? shareKey(shopChoice) : "",
  });
  const [fromScan, setFromScan] = useState(false); // "Shop that helped you" was filled from a confirmed scan
  // The named shop was paused or changed (409): J-Tech only now. Kept, so the notice can still name it
  // after the address drops ?recipient= (UI-2).
  const [gone, setGone] = useState<ShopChoice>();
  const shop = gone || intent !== "price" ? undefined : shopChoice;
  const named = shopChoice ?? gone;
  const shopVars: Record<string, string> = named ? { shop: named.name, code: named.code, town: named.town } : {};
  const [attempt, setAttempt] = useState<Stored["attempt"]>();
  const [receipt, setReceipt] = useState<Receipt>();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>("");
  const [busy, setBusy] = useState(false); // a send or check is in flight
  const [unknown, setUnknown] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot
  const [ready, setReady] = useState(false);

  // Focus moves to the heading of whatever just appeared; bumped after React commits.
  const headRef = useRef<HTMLElement | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  useEffect(() => {
    // After "Change details" no heading is new: go to the first field instead.
    if (focusTick) (headRef.current ?? document.getElementById("req-place"))?.focus();
  }, [focusTick]);
  const focusHead = () => setFocusTick((n) => n + 1);

  // CR-3: a send can finish after the visitor has left (Cancel, Home, another page). Its late answer must not
  // write the draft back to storage or touch the next page's URL.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const persist = useCallback(
    (s: Omit<Stored, "intent">) => {
      if (!mounted.current) return;
      saveStored({ intent: scope, ...s });
      markResume();
    },
    [scope],
  );

  const send = useCallback(
    async (a: NonNullable<Stored["attempt"]>, d: Draft) => {
      setBusy(true);
      setNotice("");
      // CR-1: from here the request may reach the API, so a reload must resolve this attempt, not offer edits.
      persist({ step: "pending", draft: d, attempt: a });
      const r = await sendRequest(a.key, a.payload, website);
      if (!mounted.current) return;
      setBusy(false);
      switch (r.kind) {
        case "sent":
          // The draft (and the number in it) is dropped; only the receipt stays for reload or language switch.
          setReceipt(r.receipt);
          setDraft(EMPTY);
          saveIntro(null); // shared phone: the next visitor starts without this shop
          setAttempt(undefined);
          setUnknown(false);
          setStep("sent");
          persist({ step: "sent", draft: EMPTY, receipt: r.receipt });
          break;
        case "invalid":
          setErrors(r.errors);
          setNotice(r.other ? "other" : "");
          setAttempt(undefined); // nothing was saved; the next review gets a fresh key
          setUnknown(false);
          setStep("edit");
          persist({ step: "edit", draft: d });
          break;
        case "changed": {
          // S03: nothing was shared. Keep the task and details; only J-Tech can be chosen now.
          const back: Draft = { ...d, to: "jtech", share: false, shareFor: "" };
          setGone(shopChoice);
          setDraft(back);
          setAttempt(undefined);
          setUnknown(false);
          setNotice("changed");
          setStep("edit");
          persist({ step: "edit", draft: back });
          // UI-2: drop the shop from the address so the page summary says J-Tech too; this form keeps its state.
          {
            const u = new URL(window.location.href);
            u.searchParams.delete("recipient");
            router.replace(u.pathname + u.search, { scroll: false });
          }
          break;
        }
        case "conflict":
          setAttempt(undefined);
          setUnknown(false);
          setNotice("conflict");
          setStep("edit");
          persist({ step: "edit", draft: d });
          break;
        case "failed": // refused before anything was saved (400/413/415): same attempt may be sent again
        case "throttled":
          setUnknown(false);
          setNotice(r.kind);
          setStep("review");
          persist({ step: "review", draft: d, attempt: a });
          break;
        case "unknown":
          setUnknown(true);
          setStep("pending");
          persist({ step: "pending", draft: d, attempt: a });
          break;
      }
      focusHead();
    },
    [persist, website, router, shopChoice],
  );

  // On load: restore this tab's request only when the URL says so; otherwise start clean (shared phone).
  useEffect(() => {
    setReady(true);
    fetch("/api/enquiries", { cache: "no-store" }).catch(() => {}); // wake a sleeping API (D-038)
    const resume = new URLSearchParams(window.location.search).get("resume") === "1";
    const s = resume ? loadStored(scope) : null;
    if (!s) {
      saveStored(null);
      // A shop confirmed after a scan in this tab fills "Shop that helped you"; the visitor can edit or clear it.
      const intro = loadIntro();
      if (intro) {
        setDraft((d) => ({ ...d, shop: introText(intro), introSource: "qr_confirmed" }));
        setFromScan(true);
      }
      return;
    }
    // CR-2: a choice of shop (and its permission tick) only carries over to the very same shop and revision.
    // Otherwise start the choice again from the form; nothing reviewed for another shop is reused.
    if (s.draft.to === "shop" && (!shopChoice || s.draft.shareFor !== shareKey(shopChoice))) {
      s.draft = { ...s.draft, to: "jtech", share: false, shareFor: "" };
      if (s.step === "review") s.step = "edit";
    }
    setDraft(s.draft);
    setFromScan(s.draft.introSource === "qr_confirmed");
    if (s.step === "sent" && s.receipt) {
      setReceipt(s.receipt);
      setStep("sent");
    } else if (s.step === "pending" && s.attempt) {
      // Left while a send was unanswered: resolve that attempt first, before anything can be edited.
      setAttempt(s.attempt);
      setStep("pending");
      setUnknown(true);
      void send(s.attempt, s.draft);
    } else if (s.step === "review" && s.attempt) {
      // Nothing was sent from "review" (an in-flight send is stored as "pending"), so rebuild the attempt in the
      // current language: the notice version sent must be the one this visitor is reading (CR-4).
      const rebuilt = buildPayload(intent, locale, s.draft, intent === "price" ? shopChoice : undefined, help);
      const fresh = s.attempt.payload.locale === rebuilt.locale ? s.attempt : { key: newAttemptKey(), payload: rebuilt };
      setAttempt(fresh);
      setStep("review");
      saveStored({ intent: scope, step: "review", draft: s.draft, attempt: fresh });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restore once, on mount
  }, [scope]);

  // One automatic re-check a few seconds after an unanswered send; after that the visitor decides.
  // CR-6: remembered per attempt key, and marked only when the timer fires (StrictMode re-runs effects).
  const autoChecked = useRef("");
  useEffect(() => {
    if (!unknown || busy || !attempt || autoChecked.current === attempt.key) return;
    const id = setTimeout(() => {
      autoChecked.current = attempt.key;
      void send(attempt, draft);
    }, 2500);
    return () => clearTimeout(id);
  }, [unknown, busy, attempt, draft, send]);

  const update = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    persist({ step: "edit", draft: next });
  };
  const set = (k: "place" | "phone" | "reply") => (e: { target: { value: string } }) => update({ [k]: e.target.value });
  // Any edit of the scanned shop makes it the visitor's own text ("manual"); the scan is only a suggestion.
  const setShop = (value: string) => {
    if (fromScan) {
      setFromScan(false);
      if (!value) saveIntro(null); // removing a recognised code forgets it in this tab (S06)
    }
    update({ shop: value, introSource: "manual" });
  };

  function onCheck(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    const found = validateDraft(draft, shop, help);
    setErrors(found);
    setNotice("");
    if (Object.keys(found).length) {
      focusHead();
      return;
    }
    const a = { key: newAttemptKey(), payload: buildPayload(intent, locale, draft, shop, help) };
    setAttempt(a);
    setStep("review");
    persist({ step: "review", draft, attempt: a });
    focusHead();
  }

  function onChange() {
    setAttempt(undefined); // edited details are a new attempt with a new key
    setStep("edit");
    setNotice("");
    persist({ step: "edit", draft });
    focusHead();
  }

  function onCancel() {
    saveStored(null);
    saveIntro(null);
    router.replace("/");
  }

  function onHome() {
    saveStored(null);
    saveIntro(null);
    router.replace("/");
  }

  const errorText = (f: Field): string => {
    const k = errors[f];
    if (!k) return "";
    const map: Record<Field, Record<string, string>> = {
      place: { required: t.errors.placeRequired, format: t.errors.placeFormat },
      phone: { required: t.errors.phoneRequired, format: t.errors.phoneFormat },
      reply: { required: t.errors.replyRequired, format: t.errors.replyRequired },
      shop: { required: t.errors.shopFormat, format: t.errors.shopFormat },
      share: { required: fill(t.errors.shareRequired, shopVars), format: fill(t.errors.shareRequired, shopVars) },
      note: { required: h?.noteFormat ?? "", format: h?.noteFormat ?? "" },
    };
    return map[f][k];
  };
  const describe = (f: Field, hint: string) => [hint, errors[f] ? `${FIELD_ID[f]}-error` : ""].filter(Boolean).join(" ");
  const errorFields = FIELD_ORDER.filter((f) => errors[f]);
  const headProps = (id: string) => ({ id, tabIndex: -1, ref: (el: HTMLElement | null) => void (headRef.current = el) });

  // ---------- receipt ----------
  if (step === "sent" && receipt) {
    const method = t.receipt.methods[receipt.reply] ?? t.receipt.methods.call;
    return (
      <section className="req-card req-receipt" aria-labelledby="req-receipt-title">
        <p className="req-receipt__mark" aria-hidden="true">
          ✓
        </p>
        <h2 {...headProps("req-receipt-title")}>{t.receipt.title}</h2>
        <p className="req-ref">
          <span>{t.receipt.refLabel}</span>
          <strong translate="no">{receipt.reference}</strong>
        </p>
        <p className="req-muted">{t.receipt.refNote}</p>
        <p className="req-next">
          {receipt.recipient === "named_shop" && shopChoice
            ? fill(t.receipt.nextShop, { ...shopVars, method })
            : (help && h ? h.next[help.topic] : t.receipt.next[intent as keyof T["receipt"]["next"]]).replace("{method}", () => method)}
        </p>
        <div className="req-actions">
          <button type="button" className="btn btn--primary" onClick={onHome}>
            {t.receipt.home}
          </button>
          {/* UI-1: corrections go to the business contact on this page, in the visitor's language. */}
          <a href="#contact-fallback-title" className="req-link">
            {t.receipt.correct}
          </a>
        </div>
        <p className="req-muted">{t.receipt.shared}</p>
      </section>
    );
  }

  // ---------- review, sending, unknown ----------
  if ((step === "review" || step === "pending") && attempt) {
    const p = attempt.payload;
    const place = p.place.town ?? p.place.pin ?? "";
    return (
      <section className="req-card req-review" aria-labelledby="req-review-title" aria-busy={busy || undefined}>
        {unknown ? (
          <div className="req-status" role="status">
            <h2 {...headProps("req-review-title")}>{t.unknown.title}</h2>
            <p>{t.unknown.body}</p>
          </div>
        ) : (
          <>
            <h2 {...headProps("req-review-title")}>{t.review.title}</h2>
            <p className="req-nothing">{t.review.nothing}</p>
          </>
        )}

        {(notice === "throttled" || notice === "failed") && (
          <p className="req-alert" role="alert">
            {notice === "throttled" ? t.throttled : t.failed}
          </p>
        )}

        <dl className="req-summary">
          <div>
            <dt>{t.review.request}</dt>
            <dd>{help && h ? h.tasks[help.topic] : t.review.tasks[intent as keyof T["review"]["tasks"]]}</dd>
          </div>
          <div>
            <dt>{t.review.machine}</dt>
            <dd>{machine}</dd>
          </div>
          {where && (
            <div>
              <dt>{t.where}</dt>
              <dd>{where}</dd>
            </div>
          )}
          <div>
            <dt>{t.review.place}</dt>
            <dd>{place}</dd>
          </div>
          <div>
            <dt>{t.review.phone}</dt>
            <dd translate="no">{formatMobile(p.phone)}</dd>
          </div>
          <div>
            <dt>{t.review.reply}</dt>
            <dd>{t.review.methods[p.reply as "call" | "wa"]}</dd>
          </div>
          {"note" in p && p.note && h && (
            <div>
              <dt>{h.noteLabel}</dt>
              <dd className="req-summary__note">{p.note}</dd>
            </div>
          )}
          {"introduction" in p && p.introduction && (
            <div>
              <dt>{t.review.shop}</dt>
              <dd>{p.introduction.nameOrCode}</dd>
            </div>
          )}
          <div>
            <dt>{t.review.to}</dt>
            <dd>{p.recipient.type === "named_shop" ? fill(t.review.toShop, shopVars) : t.jtech}</dd>
          </div>
          {p.recipient.type === "named_shop" && (
            <div>
              <dt>{fill(t.review.shared, shopVars)}</dt>
              <dd>{t.review.sharedWhat}</dd>
            </div>
          )}
        </dl>

        {busy && (
          <p className="req-progress" role="status">
            {unknown ? t.unknown.checking : t.sending}
          </p>
        )}

        {unknown ? (
          <>
            <div className="req-actions">
              <button type="button" className="btn btn--primary" disabled={busy} onClick={() => void send(attempt, draft)}>
                {t.unknown.again}
              </button>
              {/* CR-2: always a way out; leaving does not cancel a request that did arrive. */}
              <button type="button" className="btn-text" disabled={busy} onClick={onHome}>
                {t.receipt.home}
              </button>
            </div>
            <p className="req-muted">{t.unknown.leave}</p>
          </>
        ) : (
          <div className="req-actions">
            {/* CR-4: the reply notice whose version is sent stays in view beside the final action. */}
            <p className="req-muted req-actions__notice">{t.notice}</p>
            <button
              type="button"
              className="btn btn--primary btn--lg"
              disabled={busy}
              aria-disabled={busy || undefined}
              onClick={() => void send(attempt, draft)}
            >
              {busy ? t.sending : t.review.send}
            </button>
            <button type="button" className="btn btn--outline" disabled={busy} onClick={onChange}>
              {t.review.change}
            </button>
            <button type="button" className="btn-text" disabled={busy} onClick={onCancel}>
              {t.review.cancel}
            </button>
          </div>
        )}
      </section>
    );
  }

  // ---------- edit ----------
  return (
    <form className="req-card req-form" method="post" noValidate onSubmit={onCheck} aria-describedby="req-notice">
      {(errorFields.length > 0 || notice === "other" || notice === "conflict" || notice === "changed") && (
        <div className="error-summary" role="alert" tabIndex={-1} ref={(el) => void (headRef.current = el)}>
          <h2>{t.errors.title}</h2>
          {notice === "conflict" && <p>{t.conflict}</p>}
          {notice === "changed" && <p>{fill(t.changed, shopVars)}</p>}
          {notice === "other" && <p>{t.errors.other}</p>}
          {errorFields.length > 0 && (
            <ul>
              {errorFields.map((f) => (
                <li key={f}>
                  <a href={`#${FIELD_ID[f]}`} onClick={(e) => focusField(e, FIELD_ID[f])}>
                    {errorText(f)}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className={`field${errors.place ? " field--error" : ""}`}>
        <label htmlFor="req-place">{t.placeLabel}</label>
        <p id="req-place-hint" className="field__hint">
          {t.placeHint}
        </p>
        {errors.place && (
          <p id="req-place-error" className="field__error">
            {errorText("place")}
          </p>
        )}
        <input
          id="req-place"
          name="place"
          autoComplete="address-level2"
          maxLength={80}
          value={draft.place}
          onChange={set("place")}
          aria-invalid={errors.place ? true : undefined}
          aria-describedby={describe("place", "req-place-hint")}
        />
      </div>

      <div className={`field${errors.phone ? " field--error" : ""}`}>
        <label htmlFor="req-phone">{t.phoneLabel}</label>
        <p id="req-phone-hint" className="field__hint">
          {t.phoneHint}
        </p>
        {errors.phone && (
          <p id="req-phone-error" className="field__error">
            {errorText("phone")}
          </p>
        )}
        <input
          id="req-phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={24}
          value={draft.phone}
          onChange={set("phone")}
          aria-invalid={errors.phone ? true : undefined}
          aria-describedby={describe("phone", "req-phone-hint")}
        />
      </div>

      <fieldset
        className={`field choice${errors.reply ? " field--error" : ""}`}
        aria-describedby={errors.reply ? "req-reply-call-error" : undefined}
      >
        <legend>{t.replyLegend}</legend>
        {errors.reply && (
          <p id="req-reply-call-error" className="field__error">
            {errorText("reply")}
          </p>
        )}
        <div className="choice__options">
          <label className="choice__option" htmlFor="req-reply-call">
            <input
              id="req-reply-call"
              type="radio"
              name="reply"
              value="call"
              checked={draft.reply === "call"}
              onChange={set("reply")}
            />
            <span>
              {t.replyCall}
              <small>{t.replyCallHint}</small>
            </span>
          </label>
          <label className="choice__option" htmlFor="req-reply-wa">
            <input id="req-reply-wa" type="radio" name="reply" value="wa" checked={draft.reply === "wa"} onChange={set("reply")} />
            <span>
              {t.replyWa}
              <small>{t.replyWaHint}</small>
            </span>
          </label>
        </div>
      </fieldset>

      {help && h && (
        <div className={`field${errors.note ? " field--error" : ""}`}>
          <label htmlFor="req-note">{h.noteLabels[help.topic]}</label>
          <p id="req-note-hint" className="field__hint">
            {h.noteHints[help.topic]} {h.notePrivacy}
          </p>
          {errors.note && (
            <p id="req-note-error" className="field__error">
              {errorText("note")}
            </p>
          )}
          <textarea
            id="req-note"
            name="note"
            rows={3}
            value={draft.note}
            onChange={(e) => update({ note: e.target.value })}
            aria-invalid={errors.note ? true : undefined}
            aria-describedby={describe("note", "req-note-hint")}
          />
          {/* No maxLength: a longer paste is kept and flagged, never cut silently. */}
          <p className={`field__count${[...draft.note.trim()].length > NOTE_MAX ? " field__count--over" : ""}`} aria-hidden="true">
            {[...draft.note.trim()].length}/{NOTE_MAX}
          </p>
        </div>
      )}

      {/* Help always goes to Jtech with no shop choice (handoff, Owner help). The attribution field appears on a
          help request only when a confirmed scan filled it, or when it already holds text the visitor can clear. */}
      {(!help || fromScan || draft.shop !== "") && (
      <div className={`field${errors.shop ? " field--error" : ""}`}>
        <label htmlFor="req-shop">{t.shopLabel}</label>
        <p id="req-shop-hint" className="field__hint">
          {t.shopHint}
        </p>
        {fromScan && (
          <p id="req-shop-scan" className="field__hint field__hint--note">
            {t.introFromScan}
          </p>
        )}
        {errors.shop && (
          <p id="req-shop-error" className="field__error">
            {errorText("shop")}
          </p>
        )}
        <div className="field__with-clear">
          <input
            id="req-shop"
            name="shop"
            maxLength={80}
            value={draft.shop}
            onChange={(e) => setShop(e.target.value)}
            aria-invalid={errors.shop ? true : undefined}
            aria-describedby={describe("shop", fromScan ? "req-shop-hint req-shop-scan" : "req-shop-hint")}
          />
          {draft.shop && (
            <button
              type="button"
              className="btn-text"
              onClick={() => {
                setShop("");
                document.getElementById("req-shop")?.focus();
              }}
            >
              {t.clear}
            </button>
          )}
        </div>
      </div>
      )}

      {/* F-16: "Who should reply?" is separate from "Shop that helped you" (handoff D06). Only with a named shop. */}
      {shop && (
        <fieldset className={`field choice${errors.share ? " field--error" : ""}`}>
          <legend>{t.toLegend}</legend>
          <div className="choice__options">
            <label className="choice__option" htmlFor="req-to-jtech">
              <input
                id="req-to-jtech"
                type="radio"
                name="to"
                value="jtech"
                checked={draft.to === "jtech"}
                onChange={() => update({ to: "jtech", share: false, shareFor: "" })}
              />
              <span>
                {t.toJtech}
                <small>{t.toJtechHint}</small>
              </span>
            </label>
            <label className="choice__option" htmlFor="req-to-shop">
              <input
                id="req-to-shop"
                type="radio"
                name="to"
                value="shop"
                checked={draft.to === "shop"}
                onChange={() => update({ to: "shop", share: false, shareFor: shop ? shareKey(shop) : "" })}
              />
              <span>
                {fill(t.toShop, shopVars)}
                <small>{fill(t.toShopHint, shopVars)}</small>
              </span>
            </label>
          </div>
          {draft.to === "shop" && (
            <div className="req-share">
              <p className="req-share__title">{fill(t.shareTitle, shopVars)}</p>
              <p id="req-share-what" className="field__hint">
                {fill(t.shareText, shopVars)}
              </p>
              {errors.share && (
                <p id="req-share-error" className="field__error">
                  {errorText("share")}
                </p>
              )}
              <label className="req-share__check" htmlFor="req-share">
                <input
                  id="req-share"
                  type="checkbox"
                  checked={draft.share}
                  onChange={(e) => update({ share: e.target.checked })}
                  aria-invalid={errors.share ? true : undefined}
                  aria-describedby={describe("share", "req-share-what")}
                />
                <span>{fill(t.shareLabel, shopVars)}</span>
              </label>
            </div>
          )}
        </fieldset>
      )}

      {/* Honeypot: hidden from people and assistive technology; a bot filling it gets a quiet refusal. */}
      <div className="hp" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      <p id="req-notice" className="req-muted">
        {t.notice}
      </p>
      <button type="submit" className="btn btn--primary btn--lg" disabled={!ready} aria-disabled={!ready || undefined}>
        {t.check}
      </button>
      {!ready && (
        <noscript>
          <p className="req-alert">{t.jsNeeded}</p>
        </noscript>
      )}
    </form>
  );
}

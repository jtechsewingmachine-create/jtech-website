"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n";
import type { Messages } from "@/lib/messages";
import {
  buildPayload,
  formatMobile,
  loadStored,
  newAttemptKey,
  saveStored,
  sendRequest,
  validateDraft,
  type Draft,
  type Field,
  type FieldErrors,
  type Receipt,
  type SalesIntent,
  type Stored,
} from "@/lib/request";

type T = Messages["req"];
type Step = Stored["step"];
type Notice = "" | "throttled" | "conflict" | "other" | "failed";

const EMPTY: Draft = { place: "", phone: "", reply: "", shop: "" };
const FIELD_ORDER: Field[] = ["place", "phone", "reply", "shop"];
const FIELD_ID: Record<Field, string> = { place: "req-place", phone: "req-phone", reply: "req-reply-call", shop: "req-shop" };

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
}: {
  intent: SalesIntent;
  locale: Locale;
  t: T;
  machine: string;
  /** Visit requests: the verified site, shown on the review. */
  where?: string;
  /** A town carried from the shop search (F-15). Used only when no draft is restored. */
  initialPlace?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("edit");
  const [draft, setDraft] = useState<Draft>({ ...EMPTY, place: initialPlace });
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
      saveStored({ intent, ...s });
      markResume();
    },
    [intent],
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
    [persist, website],
  );

  // On load: restore this tab's request only when the URL says so; otherwise start clean (shared phone).
  useEffect(() => {
    setReady(true);
    fetch("/api/enquiries", { cache: "no-store" }).catch(() => {}); // wake a sleeping API (D-038)
    const resume = new URLSearchParams(window.location.search).get("resume") === "1";
    const s = resume ? loadStored(intent) : null;
    if (!s) {
      saveStored(null);
      return;
    }
    setDraft(s.draft);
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
      const fresh = s.attempt.payload.locale === buildPayload(intent, locale, s.draft).locale
        ? s.attempt
        : { key: newAttemptKey(), payload: buildPayload(intent, locale, s.draft) };
      setAttempt(fresh);
      setStep("review");
      saveStored({ intent, step: "review", draft: s.draft, attempt: fresh });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restore once, on mount
  }, [intent]);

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

  const set = (k: keyof Draft) => (e: { target: { value: string } }) => {
    const next = { ...draft, [k]: e.target.value };
    setDraft(next);
    persist({ step: "edit", draft: next });
  };

  function onCheck(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    const found = validateDraft(draft);
    setErrors(found);
    setNotice("");
    if (Object.keys(found).length) {
      focusHead();
      return;
    }
    const a = { key: newAttemptKey(), payload: buildPayload(intent, locale, draft) };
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
    router.replace("/");
  }

  function onHome() {
    saveStored(null);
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
        <p className="req-next">{t.receipt.next[intent].replace("{method}", method)}</p>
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
            <dd>{t.review.tasks[intent]}</dd>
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
          {"introduction" in p && p.introduction && (
            <div>
              <dt>{t.review.shop}</dt>
              <dd>{p.introduction.nameOrCode}</dd>
            </div>
          )}
          <div>
            <dt>{t.review.to}</dt>
            <dd>{t.jtech}</dd>
          </div>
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
      {(errorFields.length > 0 || notice === "other" || notice === "conflict") && (
        <div className="error-summary" role="alert" tabIndex={-1} ref={(el) => void (headRef.current = el)}>
          <h2>{t.errors.title}</h2>
          {notice === "conflict" && <p>{t.conflict}</p>}
          {notice === "other" && <p>{t.errors.other}</p>}
          {errorFields.length > 0 && (
            <ul>
              {errorFields.map((f) => (
                <li key={f}>
                  <a href={`#${FIELD_ID[f]}`}>{errorText(f)}</a>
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

      <div className={`field${errors.shop ? " field--error" : ""}`}>
        <label htmlFor="req-shop">{t.shopLabel}</label>
        <p id="req-shop-hint" className="field__hint">
          {t.shopHint}
        </p>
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
            onChange={set("shop")}
            aria-invalid={errors.shop ? true : undefined}
            aria-describedby={describe("shop", "req-shop-hint")}
          />
          {draft.shop && (
            <button
              type="button"
              className="btn-text"
              onClick={() => {
                set("shop")({ target: { value: "" } });
                document.getElementById("req-shop")?.focus();
              }}
            >
              {t.clear}
            </button>
          )}
        </div>
      </div>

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

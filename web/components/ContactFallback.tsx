"use client";

import { useState } from "react";
import { Phone } from "./Icons";

type Labels = { title: string; call: string; whatsapp: string; copy: string; copied: string; note: string };

/**
 * A verified, visible and copyable business contact beside the form (handoff U05): works on a desktop with
 * no dialler (copy), a phone without WhatsApp (call) and when the form's service is down. Plain links only:
 * opening one is not proof that anyone was contacted, so the note says the form was not sent.
 */
export function ContactFallback({
  t,
  phoneDisplay,
  phoneE164,
  whatsapp,
}: {
  t: Labels;
  phoneDisplay: string;
  phoneE164: string;
  whatsapp: string;
}) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(phoneDisplay);
      setCopied(true);
    } catch {
      // Clipboard blocked: select the number so the visitor can copy it by hand.
      const el = document.getElementById("contact-number");
      if (el) window.getSelection()?.selectAllChildren(el);
    }
  }
  return (
    <aside className="contact-fallback" aria-labelledby="contact-fallback-title">
      <h2 id="contact-fallback-title">{t.title}</h2>
      <p className="contact-fallback__number">
        <Phone />
        <span id="contact-number" translate="no">
          {phoneDisplay}
        </span>
      </p>
      <div className="contact-fallback__actions">
        <a className="btn btn--outline" href={`tel:${phoneE164}`}>
          {t.call}
        </a>
        <a className="btn btn--outline" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">
          {t.whatsapp}
        </a>
        <button type="button" className="btn-text" onClick={copy}>
          {t.copy}
        </button>
      </div>
      <p className="req-muted" role="status">
        {copied ? t.copied : ""}
      </p>
      <p className="req-muted">{t.note}</p>
    </aside>
  );
}

import type { MouseEvent } from "react";

/**
 * Error-summary links: move focus into the field, not just scroll to it (POLISH F-05).
 * Scrolls its label (or the fieldset's legend) into view first, so the question stays visible above the
 * input; the sticky header is cleared by `scroll-padding-top`. Without JavaScript the plain `#id` link still works.
 */
export function focusField(e: MouseEvent<HTMLAnchorElement>, id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  const label = el.closest("fieldset")?.querySelector("legend") ?? document.querySelector(`label[for="${id}"]`) ?? el;
  label.scrollIntoView({ block: "start", behavior: "instant" }); // instant: the measurement below needs the final position
  // Backstop: if a sticky header still covers the label (its height varies with width and language), nudge down.
  const header = document.querySelector<HTMLElement>(".site-header");
  if (header && getComputedStyle(header).position === "sticky") {
    const overlap = header.getBoundingClientRect().bottom + 8 - label.getBoundingClientRect().top;
    if (overlap > 0) window.scrollBy({ top: -overlap, behavior: "instant" });
  }
  el.focus({ preventScroll: true });
}

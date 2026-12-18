"use client";

import { useEffect, useRef, useState } from "react";
import { loadIntro, saveIntro } from "@/lib/request";
import type { Messages } from "@/lib/messages";

type T = Messages["intro"];
type Props = { t: T } & ({ status: "found"; code: string; name: string; town: string } | { status: "unknown" });

/**
 * "Did this shop help you?" after a shop's QR or link (`?shop=CODE`, handoff screen `intro`; F-16).
 * The server has already checked the code. Nothing is sent anywhere: a confirmed shop is kept in this tab only
 * and fills "Shop that helped you" when the visitor asks. "Continue without a shop" is always there.
 */
export function ShopIntroPrompt(props: Props) {
  const { t } = props;
  const [state, setState] = useState<"ask" | "saved" | "gone">("ask");
  const headRef = useRef<HTMLHeadingElement>(null);

  // Drop ?shop= from the address so a reload, a shared link or Back does not ask again. A history replace, not a
  // router navigation: the server part would re-render without the code and take this confirmation away.
  const clearParam = () => {
    const u = new URL(window.location.href);
    if (!u.searchParams.has("shop")) return;
    u.searchParams.delete("shop");
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
  };

  useEffect(() => {
    if (state === "saved") headRef.current?.focus();
  }, [state]);

  if (state === "gone") return null;

  const fill = (s: string) =>
    // Function replacers: a name with "$&" or "$'" is inserted as written (QA-2).
    props.status === "found" ? s.replace("{name}", () => props.name).replace("{code}", () => props.code) : s;

  return (
    <aside className="container shop-intro" aria-labelledby="shop-intro-title">
      <div className="shop-intro__box">
        {props.status === "unknown" ? (
          <>
            <h2 id="shop-intro-title">{t.unknownTitle}</h2>
            <p>{t.unknownText}</p>
            <div className="shop-intro__actions">
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => {
                  // QA-1: an unknown code says nothing about a shop confirmed earlier in this tab; keep that one.
                  clearParam();
                  setState("gone");
                }}
              >
                {t.no}
              </button>
            </div>
          </>
        ) : state === "saved" ? (
          <>
            <h2 id="shop-intro-title" tabIndex={-1} ref={headRef}>
              {props.name}
            </h2>
            <p role="status">{fill(t.saved)}</p>
            <div className="shop-intro__actions">
              <button type="button" className="btn btn--outline" onClick={() => setState("gone")}>
                {t.dismiss}
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 id="shop-intro-title">{t.title}</h2>
            <p>{fill(t.found)}</p>
            <div className="shop-intro__actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  saveIntro({ code: props.code, name: props.name });
                  clearParam();
                  setState("saved");
                }}
              >
                {t.yes}
              </button>
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => {
                  // QA-1: "not this shop" forgets only this shop; another shop confirmed earlier stays.
                  if (loadIntro()?.code === props.code) saveIntro(null);
                  clearParam();
                  setState("gone");
                }}
              >
                {t.no}
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

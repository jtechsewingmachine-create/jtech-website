"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * After a client-side page change, start keyboard navigation at the top of the new page's content.
 * Without this, Chromium sometimes keeps the sequential-focus starting point where the clicked link
 * was, so the next Tab lands in the footer. A link to `#id` is left alone (FocusOnHash handles it).
 */
export function RouteFocus() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (location.hash) return;
    const main = document.getElementById("main");
    if (main && !main.contains(document.activeElement)) main.focus({ preventScroll: true });
  }, [path]);
  return null;
}

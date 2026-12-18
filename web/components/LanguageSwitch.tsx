"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { Locale } from "@/lib/i18n";
import { LanguageLink } from "./LanguageLink";

/** A real link (works without JavaScript) to the other language that returns to this exact page. */
export function LanguageSwitch({ locale }: { locale: Locale }) {
  const path = usePathname() || "/";
  const query = useSearchParams()?.toString();
  return <LanguageLink locale={locale} back={query ? `${path}?${query}` : path} />;
}

import { getMessages } from "@/lib/i18n";
import { introShop } from "@/lib/shops";
import { ShopIntroPrompt } from "./ShopIntroPrompt";

/**
 * Server half of the shop prompt: checks `?shop=` against the directory before any shop name is shown, so an
 * unknown, paused or retired code is never displayed as a business (handoff `intro`). No code, no prompt.
 * A directory failure reads like an unknown code: continuing without a shop is always possible.
 */
export async function ShopIntro({ code }: { code: string | string[] | undefined }) {
  const raw = (Array.isArray(code) ? code[0] : code)?.slice(0, 40).trim();
  if (!raw) return null;
  const { t } = await getMessages();
  const shop = await introShop(raw);
  if (typeof shop === "string") return <ShopIntroPrompt t={t.intro} status="unknown" />;
  return <ShopIntroPrompt t={t.intro} status="found" code={shop.code} name={shop.name} town={shop.town} />;
}

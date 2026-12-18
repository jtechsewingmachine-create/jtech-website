import { getMessages } from "@/lib/i18n";

/**
 * Wraps a page that has no Kannada copy yet. In Kannada mode it says so (in Kannada) and marks the content
 * lang="en", so screen readers pronounce it correctly (WCAG 3.1.2). In English mode it adds nothing.
 */
export async function EnglishOnly({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getMessages();
  if (locale === "en") return <>{children}</>;
  return (
    <>
      <p className="untranslated">{t.untranslated}</p>
      <div lang="en">{children}</div>
    </>
  );
}

import Link from "next/link";
import { seoFor } from "@/lib/seo";
import { getMessages } from "@/lib/i18n";
import { ArrowRight, Needle } from "@/components/Icons";

const PATH = "/embroidery-work";

export const metadata = seoFor(PATH);

/**
 * Get embroidery done (handoff screens `local`, `none`). No maker has opted in yet, so this is the honest
 * empty state: no substitute machine seller, no invented availability (acceptance Q10). The opt-in
 * directory with town search and the two modes (my garment / extra shop work) comes in F-17.
 */
export default async function EmbroideryWorkPage() {
  const { t } = await getMessages();
  const w = t.work;

  return (
    <section className="container section work" aria-labelledby="work-title">
      <div className="work__head">
        <span className="work__icon">
          <Needle />
        </span>
        <h1 id="work-title">{w.h1}</h1>
        <p className="lede">{w.lede}</p>
      </div>

      <div className="empty-panel" role="status">
        <p className="empty-panel__title">{w.empty}</p>
        <p>{w.emptyNote}</p>
      </div>

      <div className="split-cards">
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

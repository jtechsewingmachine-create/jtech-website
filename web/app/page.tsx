import Link from "next/link";
import { seoFor } from "@/lib/seo";
import { getMessages } from "@/lib/i18n";
import { ShopIntro } from "@/components/ShopIntro";
import { Img } from "@/components/Img";
import { FocusOnHash } from "@/components/FocusOnHash";
import { ArrowRight, Needle, Pin, Tool, Phone } from "@/components/Icons";

const PATH = "/";

export const metadata = seoFor(PATH);

/**
 * Home (handoff screen `home`): two recognisable machine choices, two task rows, an assisted choice at
 * #choosing-help (kept from the old site), and how asking works. No rotating banners, no price.
 */

/**
 * Homepage look. Two designs are kept (owner, 2026-12-20; D-061):
 *   "light" — warm paper background (in use now)
 *   "dark"  — black stage, white + red title, numbered machine tiles (F-21)
 * Change this one word to switch; the styles for both stay in globals.css.
 */
const HOME_THEME = "light" as "light" | "dark";
type Props = { searchParams: Promise<{ shop?: string | string[] }> };

export default async function Home({ searchParams }: Props) {
  const { shop } = await searchParams;
  const { t } = await getMessages();
  const h = t.home;
  const tag = t.tags;
  const [brand, ...rest] = h.title.split(" ");

  return (
    <>
      {/* A shop's QR or link (`?shop=CODE`, F-16): asks "Did this shop help you?"; nothing else changes. */}
      <ShopIntro code={shop} />
      <section className={HOME_THEME === "dark" ? "home-hero home-hero--dark" : "home-hero"} aria-labelledby="home-title">
        <div className="container home-hero__inner">
          <div className="home-hero__intro">
            <p className="place">
              <Pin />
              <span>
                {h.place}
                <span className="place__note"> · {h.placeNote}</span>
              </span>
            </p>
            <h1 id="home-title">
              {HOME_THEME === "dark" ? (
                // Dark design: "Jtech" white, the rest (sewing machines / ಹೊಲಿಗೆ ಮಷಿನ್‌ಗಳು) in red.
                <>
                  {brand} <span className="accent">{rest.join(" ")}</span>
                </>
              ) : (
                h.title
              )}
            </h1>
            <p className="home-hero__lede">{h.lede}</p>
          </div>

          <div className="choices">
            <h2 className="choices__q">{h.question}</h2>
            <ul className="machine-choices" role="list">
              <li>
                <Link href="/machines/embroidery" className="machine-card machine-card--emb">
                  <span className="machine-card__media">
                    <Img
                      src="/images/embroidery-machine-front.webp"
                      alt={t.emb.cardAlt}
                      width={1536}
                      height={1152}
                      sizes="(max-width: 40rem) 40vw, (max-width: 64rem) 45vw, 360px"
                      priority
                    />
                    <span className="media-tag">{tag.photo}</span>
                  </span>
                  <span className="machine-card__body">
                    <span className="machine-card__title">{h.emb.title}</span>
                    <span className="machine-card__sub">{h.emb.sub}</span>
                    <ArrowRight className="machine-card__arrow" />
                  </span>
                </Link>
              </li>
              <li>
                <Link href="/machines/home-sewing" className="machine-card machine-card--sew">
                  <span className="machine-card__media">
                    <Img
                      src="/images/stylish-stitcher-studio.jpg"
                      alt={h.sewAlt}
                      width={1800}
                      height={1316}
                      sizes="(max-width: 40rem) 40vw, (max-width: 64rem) 45vw, 360px"
                      priority
                    />
                    <span className="media-tag">{tag.studio}</span>
                  </span>
                  <span className="machine-card__body">
                    <span className="machine-card__title">{h.sew.title}</span>
                    <span className="machine-card__sub">{h.sew.sub}</span>
                    <ArrowRight className="machine-card__arrow" />
                  </span>
                </Link>
              </li>
            </ul>

            <ul className="task-rows" role="list">
              <li>
                <Link href="/embroidery-work" className="task-row">
                  <span className="task-row__icon">
                    <Needle />
                  </span>
                  <span className="task-row__text">
                    <span className="task-row__title">{h.work.title}</span>
                    <span className="task-row__sub">{h.work.sub}</span>
                  </span>
                  <ArrowRight className="task-row__arrow" />
                </Link>
              </li>
              <li>
                <Link href="/support" className="task-row">
                  <span className="task-row__icon">
                    <Tool />
                  </span>
                  <span className="task-row__text">
                    <span className="task-row__title">{h.help.title}</span>
                    <span className="task-row__sub">{h.help.sub}</span>
                  </span>
                  <ArrowRight className="task-row__arrow" />
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="container section unsure" aria-labelledby="choosing-help">
        <FocusOnHash id="choosing-help" />
        <div className="unsure__head">
          <h2 id="choosing-help" tabIndex={-1}>
            {h.unsure.title}
          </h2>
          <p className="lede">{h.unsure.lede}</p>
        </div>
        <div className="compare">
          <div className="compare__item">
            <h3>{h.unsure.embTitle}</h3>
            <p>{h.unsure.emb}</p>
          </div>
          <div className="compare__item">
            <h3>{h.unsure.sewTitle}</h3>
            <p>{h.unsure.sew}</p>
          </div>
        </div>
        <div className="unsure__ask">
          <p>{h.unsure.askNote}</p>
          <Link href="/enquiry?intent=general" className="btn btn--outline">
            <Phone />
            {h.unsure.ask}
          </Link>
        </div>
      </section>

      <section className="how" aria-labelledby="how-title">
        <div className="container">
          <h2 id="how-title">{h.how.title}</h2>
          <ol className="how__steps">
            {h.how.steps.map((s, i) => (
              <li key={s.title}>
                <span className="how__num" aria-hidden="true">
                  {i + 1}
                </span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
          <p className="how__note">{h.how.note}</p>
        </div>
      </section>
    </>
  );
}

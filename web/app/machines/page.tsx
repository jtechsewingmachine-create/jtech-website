import Link from "next/link";
import { seoFor } from "@/lib/seo";
import { products } from "@/lib/products";
import { ProductGrid } from "@/components/ProductCard";
import { EnglishOnly } from "@/components/EnglishOnly";
import { StitchArt } from "@/components/StitchArt";
import { ArrowRight } from "@/components/Icons";

const PATH = "/machines";

export const metadata = seoFor(PATH);

export default function MachinesPage() {
  return (
    <EnglishOnly>
      <section className="container section page-intro">
        <h1>
          Explore Jtech <span className="accent">sewing machine models</span>
        </h1>
        <p className="lede">
          See the Jtech embroidery machine and the sample sewing machine models in this prototype. Each machine page shows which details, such as
          price and package contents, are confirmed and which are still awaiting confirmation.
        </p>
      </section>

      {/* The embroidery machine has its own page (F-13); this is the way to it from the machine list. */}
      <div className="container section section--tight">
        <Link href="/machines/embroidery" className="machine-card machine-card--wide">
          <span className="machine-card__media">
            <StitchArt uid="list-emb" />
            <span className="media-tag">Illustration</span>
          </span>
          <span className="machine-card__body">
            <span className="eyebrow">For embroidery work</span>
            <span className="machine-card__title">
              Jtech embroidery machine
            </span>
            <span className="machine-card__sub">
              A 12-needle machine for blouse necklines and saree borders. Ask for one written price with
              delivery to your town.
            </span>
            <ArrowRight className="machine-card__arrow" />
          </span>
        </Link>
      </div>

      <section className="container section section--tight" aria-labelledby="before-choosing">
        <div className="guidance">
          <h2 id="before-choosing">Before choosing a machine</h2>
          <p>
            Check the machine details, what is included and the support information before making an
            enquiry.
          </p>
          <ol className="guidance__steps prose-links">
            <li>
              <strong>Think about what you will sew.</strong> Everyday repairs, learning to sew and
              creative projects can need different machines. Describe your plans in your enquiry.
            </li>
            <li>
              <strong>Check what comes with it.</strong> A machine head is the sewing unit on its own.
              A package can add a table, stand, motor or accessories. Only the items listed on a machine
              page are included.
            </li>
            <li>
              <strong>Check support near you.</strong> See the{" "}
              <Link href="/support">support page</Link> and <Link href="/locations">locations</Link>{" "}
              for setup, repair and warranty information.
            </li>
          </ol>
        </div>
      </section>

      <section className="container section" aria-labelledby="range">
        <h2 id="range" className="visually-hidden">
          Demo machine range
        </h2>
        {products.length > 0 ? (
          <ProductGrid items={products} headingLevel={3} />
        ) : (
          <div className="empty-state">
            <h3>No machine information available</h3>
            <p>
              The prototype catalogue is currently unavailable. You can still make a general enquiry
              using the prototype form.
            </p>
            <Link href="/enquiry" className="btn btn--primary">
              Contact Jtech
            </Link>
          </div>
        )}
      </section>
    </EnglishOnly>
  );
}

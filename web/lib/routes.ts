/**
 * The route registry: every indexable page, with the five fields the search
 * research step produces.
 *
 * This is the single source of truth. Pages read their metadata from here, the
 * sitemap is generated from here, and the CI checks validate it. Adding a page
 * means adding a row — and a page whose row is missing fails the build rather
 * than shipping without a title.
 */

export type Intent =
  | "informational"
  | "comparison"
  | "commercial"
  | "navigational"
  | "local";

export type PageType = "pillar" | "child" | "comparison" | "guide" | "utility";

export interface Route {
  /** Path as served. Lowercase, hyphenated, no trailing slash. "/" for home. */
  path: string;
  /**
   * The exact search this page exists to answer. One page per query.
   *
   * `null` ONLY for a page carrying `indexable: false` — a login, checkout,
   * account or other private screen has no search target, and inventing one to
   * satisfy a field is worse than recording that it has none. The gate enforces
   * that pairing: null here without `indexable: false` fails the build.
   */
  targetQuery: string | null;
  /** What the searcher wants. Decides how the page should read. */
  intent: Intent;
  /** Shape of the page. Decides template and depth. */
  pageType: PageType;
  /** Path of the pillar this page sits under. null for a pillar or the home page. */
  clusterParent: string | null;
  /** <title>. Aim for 50–60 characters; the build fails over 60. */
  title: string;
  /** <meta name="description">. 140–160 characters. */
  description: string;
  /** Short visible name for breadcrumbs (defaults to the title before "|" or "—"). */
  breadcrumb?: string;
  /** Sitemap priority hint. Optional. */
  priority?: number;
  /** Set false for a page that should exist but not be indexed. */
  indexable?: boolean;
}

// Target queries are UNVERIFIED drafts from the blueprint; replace after search research.
export const routes: Route[] = [
  {
    path: "/",
    targetQuery: "jtech sewing machine",
    intent: "navigational",
    pageType: "pillar",
    clusterParent: null,
    title: "Jtech Sewing Machines | Sewing and Embroidery Machines",
    description:
      "Jtech sewing machines for home and tailoring, and a 12-needle embroidery machine for blouse work. Ask for a written price or a demo, with no sign-in or payment.",
    priority: 1,
  },
  {
    path: "/machines",
    breadcrumb: "Machines",
    targetQuery: "jtech sewing machine models",
    intent: "comparison",
    pageType: "pillar",
    clusterParent: null,
    title: "Jtech Sewing Machine Models | Compare What's Included",
    description:
      "Browse Jtech sewing machine models and check each one's type, package contents, price status and support details, including what is still awaiting confirmation.",
    priority: 0.9,
  },
  {
    path: "/machines/embroidery",
    breadcrumb: "Embroidery machine",
    targetQuery: "jtech embroidery machine",
    intent: "commercial",
    pageType: "child",
    clusterParent: "/machines",
    title: "Jtech Embroidery Machine | 12-Needle, Price With Delivery",
    description:
      "The Jtech 12-needle embroidery machine for blouse necklines and saree borders. Ask for a written price with delivery to your town, or ask for a live video demo.",
    priority: 0.9,
  },
  {
    path: "/machines/stylish-stitcher",
    breadcrumb: "Stylish Stitcher",
    targetQuery: "jtech stylish stitcher",
    intent: "commercial",
    pageType: "child",
    clusterParent: "/machines",
    title: "Jtech Stylish Stitcher Sewing Machine | Details and Photos",
    description:
      "Photos and details of the Jtech Stylish Stitcher sewing machine, with what is confirmed and what is still awaiting confirmation, and how to ask about it.",
    priority: 0.8,
  },
  {
    // F-17 (handoff screen `sew`): the sewing-machine choice from the home page.
    path: "/machines/home-sewing",
    breadcrumb: "Home sewing machines",
    targetQuery: "jtech home sewing machine",
    intent: "commercial",
    pageType: "child",
    clusterParent: "/machines",
    title: "Jtech Home Sewing Machines | Traditional or White",
    description:
      "Jtech sewing machines for home stitching and tailoring: the traditional black machine, head only or full set, or the white Stylish Stitcher. Ask or find a shop.",
    priority: 0.8,
  },
  {
    // F-17 (handoff screen `set`): successor of the retired demo-model-2 and demo-model-3 listings (301).
    path: "/machines/traditional",
    breadcrumb: "Traditional machine",
    targetQuery: "jtech traditional sewing machine",
    intent: "commercial",
    pageType: "child",
    clusterParent: "/machines",
    title: "Jtech Traditional Sewing Machine | Head Only or Full Set",
    description:
      "The Jtech traditional black sewing machine: the machine head alone, or a full set with a Jtech table and stand. Motor and accessories are confirmed separately.",
    priority: 0.7,
  },

  {
    path: "/enquiry",
    targetQuery: "contact jtech",
    intent: "navigational",
    pageType: "utility",
    clusterParent: null,
    title: "Contact Jtech Sewing Machines | Ask About a Machine",
    description:
      "Ask Jtech for a written machine price with delivery, a video demo, support or a trade enquiry. Asking is not an order and no payment is taken at any point.",
    indexable: false,
  },
  {
    path: "/enquiry/confirmation",
    targetQuery: "your jtech enquiry",
    intent: "navigational",
    pageType: "utility",
    clusterParent: "/enquiry",
    title: "Enquiry Confirmation | Jtech Sewing Machines",
    description:
      "Confirmation that your Jtech enquiry was sent. It is not an order and no payment is taken; the Jtech team will follow up by phone or messaging.",
    indexable: false,
  },

  {
    // No embroiderers are listed yet, so the page has nothing of its own to rank for (D-047 era): noindex
    // until the opt-in directory exists (F-17).
    path: "/embroidery-work",
    targetQuery: null,
    intent: "local",
    pageType: "utility",
    clusterParent: null,
    title: "Get Embroidery Done Near You | Jtech Sewing Machines",
    description:
      "Find a local embroiderer for a blouse or saree. Jtech is starting a list of embroiderers who choose to be listed. None are listed yet; no orders promised.",
    indexable: false,
  },
  {
    path: "/support",
    breadcrumb: "Support",
    targetQuery: "jtech sewing machine support",
    intent: "informational",
    pageType: "utility",
    clusterParent: null,
    title: "Jtech Sewing Machine Support | Lessons, Repairs, Supplies",
    description:
      "Help with a Jtech sewing machine: learning to use it, a repair or warranty question, thread and supplies, or a design file. A person replies; no serial needed.",
    priority: 0.6,
  },
  {
    // F-15: no verified shop yet (PENDING P-11), so the page stays out of the index until one is listed.
    path: "/locations",
    breadcrumb: "Find a shop",
    targetQuery: "jtech shop near me",
    intent: "local",
    pageType: "utility",
    clusterParent: null,
    title: "Find a Jtech Shop Near You | Search by Town or PIN",
    description:
      "Search Jtech-confirmed shops by town or PIN and see what each one helps with: machine prices, demos, repairs or supplies. You can also ask Jtech directly.",
    indexable: false,
  },

];

export const routeFor = (path: string): Route => {
  const route = routes.find((r) => r.path === path);
  if (!route) {
    throw new Error(
      `No route registered for "${path}". Add it to lib/routes.ts before creating the page.`,
    );
  }
  return route;
};

export const childrenOf = (path: string): Route[] =>
  routes.filter((r) => r.clusterParent === path);

export const indexableRoutes = (): Route[] =>
  routes.filter((r) => r.indexable !== false);

/**
 * The sitemap chunk ids, derived from the route count.
 *
 * The sitemap, the sitemap index and robots.txt all read this one function, so
 * they cannot disagree about how many files exist or what they are called.
 */
export const sitemapChunkIds = (chunkSize: number): number[] => {
  const count = Math.max(1, Math.ceil(indexableRoutes().length / chunkSize));
  return Array.from({ length: count }, (_, i) => i);
};

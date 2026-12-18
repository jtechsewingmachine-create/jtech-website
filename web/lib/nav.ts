/** Site navigation, shared by header and footer so labels and targets cannot drift. Labels come from lib/messages.ts. */
import type { Messages } from "./messages";

/** The three public tasks (handoff D02). "Find a shop" and the language switch sit beside them as utilities. */
export const mainNav = (t: Messages) =>
  [
    { href: "/machines", label: t.nav.machines },
    { href: "/embroidery-work", label: t.nav.work },
    { href: "/support", label: t.nav.help },
  ] as const;

export const footerNav = (t: Messages) =>
  [
    {
      heading: t.footer.explore,
      links: [
        { href: "/machines/embroidery", label: t.footer.embroidery },
        { href: "/machines", label: t.footer.sewing },
        { href: "/embroidery-work", label: t.footer.work },
      ],
    },
    {
      heading: t.footer.help,
      links: [
        { href: "/support", label: t.footer.machineHelp },
        { href: "/locations", label: t.footer.shop },
        { href: "/support#contact", label: t.footer.contact },
      ],
    },
    {
      heading: t.footer.business,
      links: [{ href: "/enquiry?intent=trade", label: t.footer.trade }],
    },
  ] as const;

import { parsePlace } from "./request";

/**
 * Embroiderers who chose to be listed (handoff screens `local`, `maker`, `none`; F-17). One directory serves
 * "My garment" and "Extra shop orders". A profile appears only after its owner opts in to that visibility and
 * type of work, with an area instead of a home address (PENDING P-15). None has opted in yet, so every search
 * answers honestly that nobody is listed there: never a machine seller instead, never invented availability (Q10).
 */
export const WORK_MODES = ["garment", "orders"] as const;
export type WorkMode = (typeof WORK_MODES)[number];
export const isWorkMode = (v: unknown): v is WorkMode => WORK_MODES.includes(v as WorkMode);

export type MakerLookup =
  | { status: "empty" } // no search yet
  | { status: "invalid"; query: string }
  | { status: "none"; query: string; place: string };

export function lookupMakers(query: string): MakerLookup {
  const q = query.trim();
  if (!q) return { status: "empty" };
  const p = parsePlace(q);
  if (typeof p === "string") return { status: "invalid", query: q };
  // The visitor's own spelling is shown back (F-15 QA-3). No listing exists yet, so there is nothing to match.
  return { status: "none", query: q, place: p.town ?? p.pin ?? q };
}

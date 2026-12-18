/** Inline stroke icons (24px grid, currentColor). Decorative: always aria-hidden. */
type P = { className?: string };
const base = (className?: string) => ({
  className: `icon${className ? ` ${className}` : ""}`,
  viewBox: "0 0 24 24",
  width: 24,
  height: 24,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
});

export const ArrowRight = ({ className }: P) => (
  <svg {...base(className)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
export const Pin = ({ className }: P) => (
  <svg {...base(className)}><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
);
/** Needle and thread: garment work. */
export const Needle = ({ className }: P) => (
  <svg {...base(className)}><path d="M19.5 4.5 7 17l-2 2.5L4.5 19 7 17" /><ellipse cx="18" cy="6" rx="1" ry="2" transform="rotate(45 18 6)" /><path d="M17 7c-4 1-6 5-9 6s-4-1-4-3" /></svg>
);
/** Spanner: machine help. */
export const Tool = ({ className }: P) => (
  <svg {...base(className)}><path d="M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-4-4 1.3-1.3m4.4-9.4L13 4.6a4 4 0 0 0-5.6 5.6l1.7 1.7" /><path d="m3 21 6-6" /></svg>
);
export const Phone = ({ className }: P) => (
  <svg {...base(className)}><path d="M5 4h3l1.5 4-2 1.2a11 11 0 0 0 5.3 5.3l1.2-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" /></svg>
);
export const Check = ({ className }: P) => (
  <svg {...base(className)}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);
export const Video = ({ className }: P) => (
  <svg {...base(className)}><rect x="3" y="6" width="13" height="12" rx="2" /><path d="m16 10.5 5-3v9l-5-3" /></svg>
);
export const Store = ({ className }: P) => (
  <svg {...base(className)}><path d="M4 9.5V20h16V9.5M3 9.5 5 4h14l2 5.5a2.5 2.5 0 0 1-4.5 1.5 2.5 2.5 0 0 1-4.5 0 2.5 2.5 0 0 1-4.5 0A2.5 2.5 0 0 1 3 9.5Z" /><path d="M10 20v-5h4v5" /></svg>
);
export const Doc = ({ className }: P) => (
  <svg {...base(className)}><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4M10 12h5M10 16h5" /></svg>
);

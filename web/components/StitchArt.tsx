/**
 * Illustration of an embroidered blouse back-neck: gold running stitches and small flowers on red fabric.
 * Stands in while the real embroidery photos await approval (D-043). It shows the kind of work, never the
 * machine's actual output, so wherever it carries meaning the page says so in visible text.
 */
const FLOWERS: [number, number, number][] = [
  [41, 30, 0.8], [47, 96, 1], [70, 160, 1], [112, 214, 1], [200, 250, 1.2],
  [288, 214, 1], [330, 160, 1], [353, 96, 1], [359, 30, 0.8],
];
const KNOTS: [number, number][] = [
  [44, 63], [56, 129], [88, 189], [154, 240], [246, 240], [312, 189], [344, 129], [356, 63],
];

function Flower({ x, y, s, uid }: { x: number; y: number; s: number; uid: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="0" cy="-7" rx="4.2" ry="7" transform={`rotate(${a})`} fill={`url(#${uid}-gold)`} />
      ))}
      <circle r="3.4" fill="#7a0f1d" />
      <circle r="1.4" fill="#f3d58a" />
    </g>
  );
}

export function StitchArt({ label, className, uid = "jt" }: { label?: string; className?: string; uid?: string }) {
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (
    <svg className={className} viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" {...a11y} focusable="false">
      <defs>
        <linearGradient id={`${uid}-fabric`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b51f30" />
          <stop offset="1" stopColor="#8c1222" />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6dc95" />
          <stop offset="1" stopColor="#d49a2e" />
        </linearGradient>
        <linearGradient id={`${uid}-lining`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7efe2" />
          <stop offset="1" stopColor="#e6d6bd" />
        </linearGradient>
        <pattern id={`${uid}-weave`} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 6 6 0" stroke="#000" strokeOpacity=".12" strokeWidth="1" />
        </pattern>
        <radialGradient id={`${uid}-shade`} cx=".5" cy=".2" r=".9">
          <stop offset=".55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".35" />
        </radialGradient>
      </defs>
      {/* Inside the neckline: the cream lining of the blouse, lit from above. */}
      <rect width="400" height="300" fill={`url(#${uid}-lining)`} />
      <path d="M0 0H70C70 150 130 230 200 230S330 150 330 0H400V300H0Z" fill={`url(#${uid}-fabric)`} />
      <path d="M0 0H70C70 150 130 230 200 230S330 150 330 0H400V300H0Z" fill={`url(#${uid}-weave)`} />
      <path d="M70 0C70 150 130 230 200 230S330 150 330 0" fill="none" stroke="#5a0d17" strokeOpacity=".35" strokeWidth="7" />
      {/* Piping along the cut edge, then two rows of running stitch. */}
      <path d="M70 0C70 150 130 230 200 230S330 150 330 0" fill="none" stroke="#f3d58a" strokeWidth="3" />
      <path d="M57 0C57 160 124 243 200 243S343 160 343 0" fill="none" stroke="#f3d58a" strokeWidth="1.6" strokeDasharray="5 4" strokeLinecap="round" />
      <path d="M25 0C25 184 108 276 200 276S375 184 375 0" fill="none" stroke="#f3d58a" strokeWidth="1.6" strokeDasharray="5 4" strokeLinecap="round" />
      {FLOWERS.map(([x, y, s]) => <Flower key={`${x}-${y}`} x={x} y={y} s={s} uid={uid} />)}
      {KNOTS.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.2" fill="#f3d58a" />)}
      <rect width="400" height="300" fill={`url(#${uid}-shade)`} />
    </svg>
  );
}

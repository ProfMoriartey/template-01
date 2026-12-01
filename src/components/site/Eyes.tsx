/*
 * The footer's eyes: { ( ) ( ) } drawn as four flipbook frames and swapped with a stepped
 * CSS animation (no JavaScript). The loop is 4 s, each frame 1/12 of it (0.33 s):
 *
 *   0.00 open · 0.33 glance right · 0.67 glance left · 1.00 blink · 1.33 open · 1.67 blink · 2.00–4.00 open
 *
 * Shapes are stroked paths in a 1200 × 520 box, so they scale to any width and take
 * the footer's ink colour.
 */
const H = 520;
const brace = (x: number, dir: 1 | -1) => {
  // dir 1: "{" opening right; -1: "}" mirrored around x
  const s = (v: number) => x + dir * v;
  return `M ${s(140)} 34 C ${s(70)} 34 ${s(72)} 70 ${s(72)} 130 L ${s(72)} 200 C ${s(72)} 238 ${s(52)} 260 ${s(12)} 260 C ${s(52)} 260 ${s(72)} 282 ${s(72)} 320 L ${s(72)} 390 C ${s(72)} 450 ${s(70)} 486 ${s(140)} 486`;
};
const paren = (x: number, dir: 1 | -1) => `M ${x} 40 C ${x + dir * 110} 150 ${x + dir * 110} 370 ${x} 480`;
const dash = (cx: number) => `M ${cx - 70} 260 L ${cx + 70} 260`;

const EYES = [
  { l: 360, r: 480 },
  { l: 720, r: 840 },
];

const FRAMES = [
  // open: ( ) ( )
  EYES.flatMap((e) => [paren(e.l, -1), paren(e.r, 1)]),
  // glance right: one ")" per eye, at its right side
  EYES.map((e) => paren(e.r, 1)),
  // glance left: one "(" per eye, at its left side
  EYES.map((e) => paren(e.l, -1)),
  // blink
  EYES.map((e) => dash((e.l + e.r) / 2)),
];

export function Eyes({ label, className = "" }: { label: string; className?: string }) {
  return (
    <div className={className} role="img" aria-label={label}>
      {FRAMES.map((paths, i) => (
        <svg key={i} viewBox={`0 0 1200 ${H}`} data-frame={i + 1} aria-hidden="true">
          <path d={brace(20, 1)} />
          <path d={brace(1180, -1)} />
          {paths.map((d) => (
            <path key={d} d={d} />
          ))}
        </svg>
      ))}
    </div>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { site, type Frame } from "@/content/site";
import styles from "./Product.module.css";

const page = site.framePage;
const MM = 4.4; // drawing scale: SVG units per millimetre

/** The lens outline inside its box, roughly matching the frame's shape */
function lensPath(shape: Frame["shape"], x: number, y: number, w: number, h: number) {
  const r = shape === "round" ? Math.min(w, h) / 2 : shape === "square" ? h * 0.2 : h * 0.42;
  if (shape === "round") return `M ${x + w / 2} ${y} a ${w / 2} ${h / 2} 0 1 0 0.01 0 Z`;
  return `M ${x + r} ${y} H ${x + w - r} Q ${x + w} ${y} ${x + w} ${y + r} V ${y + h - r} Q ${x + w} ${y + h} ${x + w - r} ${y + h} H ${x + r} Q ${x} ${y + h} ${x} ${y + h - r} V ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
}

/**
 * Frame size drawn as opticians measure it (the boxing system): each lens sits in its own box;
 * A is the box width, B its height, DBL the distance between the boxes (the bridge), plus the arm.
 * Lines draw themselves in 1.2 s when the diagram comes on screen.
 */
export function SizeDiagram({ frame }: { frame: Frame }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (el.dataset.in = "", io.disconnect()), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const { lens, bridge, temple, height, weight } = frame.size;
  const A = lens * MM;
  const B = height * MM;
  const D = bridge * MM;
  const x0 = 40;
  const y0 = 70;
  const x1 = x0 + A + D;
  const width = x1 + A + 70;
  const arm = temple * MM * 0.5;
  const armY = y0 + B + 70;
  const tick = (x: number, y: number, vertical = false) => (vertical ? `M ${x - 6} ${y} H ${x + 6}` : `M ${x} ${y - 6} V ${y + 6}`);

  return (
    <section className={styles.size} data-section="size" data-label={page.sizeTitle} data-tone="paper">
      <div className={styles.sizeText}>
        <p className="label">{page.sizeTitle}</p>
        <h2 className={`${styles.code} display tnum`}>
          {lens}
          <span>□</span>
          {bridge}-{temple}
        </h2>
        <p className={styles.note}>{page.sizeNote}</p>
        <table className={styles.table}>
          <tbody>
            <tr><th>Lens width (A)</th><td className="tnum">{lens} mm</td></tr>
            <tr><th>Bridge (DBL)</th><td className="tnum">{bridge} mm</td></tr>
            <tr><th>Lens height (B)</th><td className="tnum">{height} mm</td></tr>
            <tr><th>Arm</th><td className="tnum">{temple} mm</td></tr>
            <tr><th>Weight</th><td className="tnum">{weight} g</td></tr>
            <tr><th>Fit</th><td>{page.fit[frame.fit]}</td></tr>
          </tbody>
        </table>
      </div>
      <svg ref={ref} className={styles.diagram} viewBox={`0 0 ${width} ${armY + 50}`} role="img" aria-label={`Size diagram: lens ${lens} mm wide and ${height} mm high, bridge ${bridge} mm, arm ${temple} mm`}>
        <g className={styles.boxes}>
          <rect x={x0} y={y0} width={A} height={B} pathLength={1} />
          <rect x={x1} y={y0} width={A} height={B} pathLength={1} />
        </g>
        <g className={styles.lenses}>
          <path d={lensPath(frame.shape, x0, y0, A, B)} pathLength={1} />
          <path d={lensPath(frame.shape, x1, y0, A, B)} pathLength={1} />
          <path d={`M ${x0 + A} ${y0 + B * 0.3} Q ${x0 + A + D / 2} ${y0 + B * 0.18} ${x1} ${y0 + B * 0.3}`} pathLength={1} />
        </g>
        <g className={styles.dims}>
          <path d={`M ${x0} ${y0 - 28} H ${x0 + A} ${tick(x0, y0 - 28)} ${tick(x0 + A, y0 - 28)}`} pathLength={1} />
          <path d={`M ${x0 + A} ${y0 - 52} H ${x1} ${tick(x0 + A, y0 - 52)} ${tick(x1, y0 - 52)}`} pathLength={1} />
          <path d={`M ${x1 + A + 28} ${y0} V ${y0 + B} ${tick(x1 + A + 28, y0, true)} ${tick(x1 + A + 28, y0 + B, true)}`} pathLength={1} />
          <path d={`M ${x0} ${armY} H ${x0 + arm} ${tick(x0, armY)} ${tick(x0 + arm, armY)}`} pathLength={1} />
        </g>
        <g className={styles.dimText}>
          <text x={x0 + A / 2} y={y0 - 38} textAnchor="middle">A {lens}</text>
          <text x={x0 + A + D / 2} y={y0 - 62} textAnchor="middle">DBL {bridge}</text>
          <text x={x1 + A + 40} y={y0 + B / 2 + 4}>B {height}</text>
          <text x={x0 + arm + 14} y={armY + 4}>Arm {temple} (half scale)</text>
        </g>
      </svg>
    </section>
  );
}

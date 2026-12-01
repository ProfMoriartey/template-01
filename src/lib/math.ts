export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before a, 1 after b, a straight line between */
export const ramp = (v: number, a: number, b: number) => clamp((v - a) / Math.max(b - a, 1e-4));
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
/** Frame-rate independent approach: closes `rate` of the gap per 1/60 s */
export const damp = (rate: number, dt: number) => 1 - Math.pow(1 - rate, 60 * dt);

/**
 * Seeded random numbers (mulberry32). The same seed always gives the same sequence,
 * so the typed manifesto and the story path look identical on every visit.
 */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Reads a colour token from :root as [r, g, b] in 0–1 */
export function cssColor(name: string, fallback = "#ffffff"): [number, number, number] {
  const raw = typeof window === "undefined" ? fallback : getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  return hexToRgb(raw);
}

export function cssVar(name: string, fallback = "#ffffff") {
  if (typeof window === "undefined") return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h.slice(0, 6), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

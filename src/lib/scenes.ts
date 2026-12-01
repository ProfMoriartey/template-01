import type { Backdrop, FrameFinish, FrameShape, Media } from "@/content/site";
import { cssVar, seeded } from "./math";

type SceneMedia = Extract<Media, { type: "scene" }>;
type Ctx = CanvasRenderingContext2D;

/*
 * Placeholder pictures drawn in code. One key light sits at the upper left (LIGHT), so every
 * surface is lighter on that side, highlights sit there and shadows fall to the lower right.
 * Colours come from the --scene-* and --acetate-* / --metal-* tokens.
 */
const LIGHT = { x: -0.62, y: -0.78 };

const BACKDROP_VAR: Record<Backdrop, string> = {
  mist: "--scene-mist",
  sand: "--scene-sand",
  slate: "--scene-slate",
  sage: "--scene-sage",
  blush: "--scene-blush",
  paper: "--scene-paper",
};
export const FINISH_VAR: Record<FrameFinish, string> = {
  tortoise: "--acetate-tortoise",
  black: "--acetate-black",
  crystal: "--acetate-crystal",
  honey: "--acetate-honey",
  olive: "--acetate-olive",
  rose: "--acetate-rose",
  steel: "--metal-steel",
  gold: "--metal-gold",
};

/* ---------- colour helpers ---------- */
function rgb(hex: string) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Mixes a colour toward white (amt > 0) or black (amt < 0) */
function shade(hex: string, amt: number, alpha = 1) {
  const [r, g, b] = rgb(hex);
  const t = amt > 0 ? 255 : 0;
  const k = Math.abs(amt);
  return `rgba(${Math.round(r + (t - r) * k)},${Math.round(g + (t - g) * k)},${Math.round(b + (t - b) * k)},${alpha})`;
}
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

/* ---------- backdrop: wall, table, light pool ---------- */
function drawBackdrop(ctx: Ctx, w: number, h: number, base: string, horizon: number) {
  // Wall: lit from the upper left, falling off to the right
  const wall = ctx.createLinearGradient(0, 0, w, h * horizon);
  wall.addColorStop(0, shade(base, 0.32));
  wall.addColorStop(0.55, shade(base, 0.05));
  wall.addColorStop(1, shade(base, -0.18));
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);

  // Pool of light on the wall
  const pool = ctx.createRadialGradient(w * 0.25, h * 0.15, 0, w * 0.25, h * 0.15, Math.max(w, h) * 0.75);
  pool.addColorStop(0, "rgba(255,255,255,0.32)");
  pool.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, w, h);

  // Table: slightly darker than the wall, brighter toward the front
  const y0 = h * horizon;
  const table = ctx.createLinearGradient(0, y0, 0, h);
  table.addColorStop(0, shade(base, -0.22));
  table.addColorStop(0.12, shade(base, -0.06));
  table.addColorStop(1, shade(base, 0.12));
  ctx.fillStyle = table;
  ctx.fillRect(0, y0, w, h - y0);
  // Soft edge where table meets wall
  const edge = ctx.createLinearGradient(0, y0 - h * 0.02, 0, y0 + h * 0.03);
  edge.addColorStop(0, "rgba(0,0,0,0)");
  edge.addColorStop(0.45, "rgba(0,0,0,0.10)");
  edge.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, y0 - h * 0.02, w, h * 0.05);
  // Light on the table
  const spot = ctx.createRadialGradient(w * 0.45, h * 0.86, 0, w * 0.45, h * 0.86, w * 0.6);
  spot.addColorStop(0, "rgba(255,255,255,0.18)");
  spot.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = spot;
  ctx.fillRect(0, y0, w, h - y0);
}

function finish(ctx: Ctx, w: number, h: number) {
  // Vignette
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.62);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.22)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  // Grain
  const n = document.createElement("canvas");
  n.width = n.height = 128;
  const nc = n.getContext("2d")!;
  const img = nc.createImageData(128, 128);
  const rand = seeded(11);
  for (let i = 0; i < img.data.length; i += 4) {
    const g = rand() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = g;
    img.data[i + 3] = 255;
  }
  nc.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = ctx.createPattern(n, "repeat")!;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Soft shadow of any path, cast away from the light */
function castShadow(ctx: Ctx, path: Path2D, dist: number, blur: number, alpha: number, squash = 1) {
  ctx.save();
  ctx.filter = `blur(${blur}px)`;
  ctx.fillStyle = `rgba(10,14,30,${alpha})`;
  ctx.translate(-LIGHT.x * dist, -LIGHT.y * dist * squash);
  ctx.fill(path);
  ctx.restore();
}

/* ---------- frames ---------- */
function lensPath(shape: FrameShape, cx: number, cy: number, r: number, side: 1 | -1) {
  const p = new Path2D();
  const rx = r;
  const ry = shape === "aviator" ? r * 0.92 : shape === "square" ? r * 0.78 : shape === "cateye" ? r * 0.74 : r * 0.9;
  if (shape === "round") {
    p.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  } else if (shape === "panto") {
    // Round with a flattened brow line
    const top = cy - ry * 0.78;
    p.moveTo(cx - rx * 0.86, top);
    p.lineTo(cx + rx * 0.86, top);
    p.bezierCurveTo(cx + rx * 1.08, top + ry * 0.4, cx + rx, cy + ry * 0.7, cx, cy + ry);
    p.bezierCurveTo(cx - rx, cy + ry * 0.7, cx - rx * 1.08, top + ry * 0.4, cx - rx * 0.86, top);
  } else if (shape === "square") {
    const x = cx - rx, y = cy - ry, ww = rx * 2, hh = ry * 2, k = r * 0.32;
    p.roundRect(x, y, ww, hh, [k, k, k * 1.4, k * 1.4]);
  } else if (shape === "cateye") {
    // Upswept outer corner
    const o = side; // outer direction
    p.moveTo(cx - o * rx * 0.95, cy - ry * 0.55);
    p.bezierCurveTo(cx - o * rx * 0.3, cy - ry * 1.05, cx + o * rx * 0.7, cy - ry * 1.25, cx + o * rx * 1.12, cy - ry * 1.05);
    p.bezierCurveTo(cx + o * rx * 1.1, cy + ry * 0.2, cx + o * rx * 0.6, cy + ry * 0.95, cx, cy + ry * 0.95);
    p.bezierCurveTo(cx - o * rx * 0.75, cy + ry * 0.95, cx - o * rx * 1.05, cy + ry * 0.1, cx - o * rx * 0.95, cy - ry * 0.55);
  } else {
    // Aviator teardrop: wide on top, deeper toward the outside
    const o = side;
    p.moveTo(cx - o * rx * 0.9, cy - ry * 0.75);
    p.bezierCurveTo(cx - o * rx * 0.2, cy - ry * 0.95, cx + o * rx * 0.9, cy - ry * 0.95, cx + o * rx, cy - ry * 0.35);
    p.bezierCurveTo(cx + o * rx * 1.1, cy + ry * 0.7, cx + o * rx * 0.3, cy + ry * 1.12, cx - o * rx * 0.25, cy + ry * 0.95);
    p.bezierCurveTo(cx - o * rx * 0.9, cy + ry * 0.75, cx - o * rx * 1.02, cy - ry * 0.1, cx - o * rx * 0.9, cy - ry * 0.75);
  }
  p.closePath();
  return p;
}

/** Mottled tortoiseshell or plain acetate fill */
function acetatePattern(ctx: Ctx, finishName: FrameFinish, color: string, size: number) {
  if (finishName !== "tortoise") return color;
  const c = document.createElement("canvas");
  c.width = c.height = Math.max(64, Math.round(size));
  const x = c.getContext("2d")!;
  x.fillStyle = shade(color, 0.15);
  x.fillRect(0, 0, c.width, c.height);
  const rand = seeded(5);
  for (let i = 0; i < 60; i++) {
    const r = (0.04 + rand() * 0.12) * c.width;
    x.fillStyle = rand() > 0.5 ? shade(color, -0.55, 0.75) : shade("#d9902f", 0.1, 0.55);
    x.filter = `blur(${r * 0.35}px)`;
    x.beginPath();
    x.ellipse(rand() * c.width, rand() * c.height, r, r * (0.5 + rand() * 0.6), rand() * 3, 0, Math.PI * 2);
    x.fill();
  }
  return ctx.createPattern(c, "repeat")!;
}

function drawFrames(ctx: Ctx, w: number, h: number, shape: FrameShape, finishName: FrameFinish, zoom: number, wall: string) {
  const color = cssVar(FINISH_VAR[finishName], "#7a4520");
  const metal = finishName === "steel" || finishName === "gold";
  const crystal = finishName === "crystal";
  const size = Math.min(w / 2.9, h / 1.55) * zoom;
  const r = size * 0.5;
  const cx = w / 2;
  const cy = h * 0.5;
  const gap = r * (metal ? 0.42 : 0.36);
  const L = { x: cx - gap / 2 - r, y: cy };
  const R = { x: cx + gap / 2 + r, y: cy };
  const t = metal ? Math.max(2, r * 0.07) : Math.max(4, r * 0.2); // rim thickness

  const left = lensPath(shape, L.x, L.y, r, -1);
  const right = lensPath(shape, R.x, R.y, r, 1);
  const bridge = new Path2D();
  const by = cy - r * (shape === "aviator" ? 0.62 : 0.42);
  bridge.moveTo(L.x + r * 0.92, by + r * 0.08);
  bridge.quadraticCurveTo(cx, by - r * 0.2, R.x - r * 0.92, by + r * 0.08);
  if (shape === "aviator") {
    bridge.moveTo(L.x + r * 0.7, cy - r * 0.86);
    bridge.lineTo(R.x - r * 0.7, cy - r * 0.86);
  }
  // Temples folded flat behind the lenses, seen through the glass, ending in curled tips
  const temples = new Path2D();
  const ty = cy - r * 0.5;
  temples.moveTo(L.x - r * 1.0, ty);
  temples.quadraticCurveTo(cx, ty + r * 0.18, R.x + r * 0.15, ty + r * 0.42);
  temples.quadraticCurveTo(R.x + r * 0.42, ty + r * 0.5, R.x + r * 0.5, ty + r * 0.78);
  temples.moveTo(R.x + r * 1.0, ty);
  temples.quadraticCurveTo(cx, ty + r * 0.5, L.x - r * 0.15, ty + r * 0.72);
  temples.quadraticCurveTo(L.x - r * 0.42, ty + r * 0.8, L.x - r * 0.48, ty + r * 1.02);

  // Outline used for shadows
  const outline = new Path2D();
  outline.addPath(left);
  outline.addPath(right);

  // 1. Long soft shadow on the table/wall, then a tight contact shadow
  ctx.save();
  ctx.lineWidth = t * 1.4;
  ctx.filter = `blur(${r * 0.18}px)`;
  ctx.strokeStyle = "rgba(10,14,30,0.30)";
  ctx.translate(-LIGHT.x * r * 0.35, -LIGHT.y * r * 0.3);
  ctx.stroke(outline);
  ctx.stroke(bridge);
  ctx.restore();
  // Lenses darken the surface a little (glass absorbs some light) and focus a caustic
  castShadow(ctx, outline, r * 0.3, r * 0.12, 0.08);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.filter = `blur(${r * 0.08}px)`;
  for (const p of [L, R]) {
    const g = ctx.createRadialGradient(p.x + r * 0.42, p.y + r * 0.5, 0, p.x + r * 0.42, p.y + r * 0.5, r * 0.45);
    g.addColorStop(0, "rgba(255,250,235,0.18)");
    g.addColorStop(1, "rgba(255,250,235,0)");
    ctx.fillStyle = g;
    ctx.fillRect(p.x - r, p.y - r, r * 2.2, r * 2.2);
  }
  ctx.restore();

  // 2. Temples (in the frame's own shade, darker as they recede)
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = t * (metal ? 0.9 : 0.5);
  ctx.strokeStyle = shade(color, -0.3, crystal ? 0.45 : 0.85);
  ctx.stroke(temples);
  ctx.restore();

  // 3. Glass: tinted by the wall, darker at the edge, a reflected window streak
  for (const [p, path] of [[L, left], [R, right]] as const) {
    ctx.save();
    ctx.clip(path);
    const g = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.1, p.x, p.y, r * 1.1);
    g.addColorStop(0, shade(wall, 0.4, 0.18));
    g.addColorStop(0.7, shade(wall, -0.1, 0.12));
    g.addColorStop(1, shade(wall, -0.5, 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(p.x - r * 1.3, p.y - r * 1.3, r * 2.6, r * 2.6);
    // Window reflection: a slanted bright band, softer on the right lens (further from the light)
    const s = ctx.createLinearGradient(p.x - r, p.y - r, p.x + r * 0.2, p.y + r * 0.6);
    const k = p === L ? 1 : 0.65;
    s.addColorStop(0.18, "rgba(255,255,255,0)");
    s.addColorStop(0.28, `rgba(255,255,255,${0.55 * k})`);
    s.addColorStop(0.36, `rgba(255,255,255,${0.08 * k})`);
    s.addColorStop(0.44, `rgba(255,255,255,${0.3 * k})`);
    s.addColorStop(0.5, "rgba(255,255,255,0)");
    ctx.fillStyle = s;
    ctx.fillRect(p.x - r * 1.3, p.y - r * 1.3, r * 2.6, r * 2.6);
    ctx.restore();
  }

  // 4. Rims, drawn on their own layer so shading only lands on the frame
  const layer = document.createElement("canvas");
  layer.width = w;
  layer.height = h;
  const lc = layer.getContext("2d")!;
  lc.lineJoin = "round";
  lc.lineCap = "round";
  lc.lineWidth = t;
  lc.strokeStyle = metal ? color : acetatePattern(lc, finishName, color, r);
  lc.globalAlpha = crystal ? 0.62 : 1;
  lc.stroke(left);
  lc.stroke(right);
  lc.lineWidth = t * (metal ? 1 : 0.9);
  lc.stroke(bridge);
  lc.globalAlpha = 1;
  // Shading: light from the upper left across the whole front
  lc.globalCompositeOperation = "source-atop";
  const sh = lc.createLinearGradient(cx + LIGHT.x * r * 2.4, cy + LIGHT.y * r * 1.4, cx - LIGHT.x * r * 2.4, cy - LIGHT.y * r * 1.4);
  sh.addColorStop(0, metal ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.28)");
  sh.addColorStop(0.45, "rgba(0,0,0,0)");
  sh.addColorStop(1, metal ? "rgba(0,0,0,0.5)" : "rgba(0,0,0,0.42)");
  lc.fillStyle = sh;
  lc.fillRect(0, 0, w, h);
  // Inner shading: each rim is a rounded bar, so its inner edge falls into shade
  lc.lineWidth = t * 0.45;
  lc.strokeStyle = `rgba(0,0,0,${metal ? 0.25 : 0.22})`;
  lc.save();
  lc.translate(-LIGHT.x * t * 0.28, -LIGHT.y * t * 0.28);
  lc.stroke(left);
  lc.stroke(right);
  lc.restore();
  ctx.drawImage(layer, 0, 0);

  // 5. Specular highlights along the lit edge of each rim
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1, t * (metal ? 0.35 : 0.16));
  ctx.strokeStyle = `rgba(255,255,255,${metal ? 0.85 : luminance(color) > 0.6 ? 0.7 : 0.55})`;
  for (const p of [L, R]) {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 0.98 - t * 0.2, r * 0.86, 0, Math.PI * 1.06, Math.PI * 1.42);
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------- single lens on the table ---------- */
function drawLens(ctx: Ctx, w: number, h: number, zoom: number, wall: string, src: HTMLCanvasElement) {
  const r = Math.min(w, h) * 0.3 * zoom;
  const cx = w * 0.5;
  const cy = h * 0.55;
  const disc = new Path2D();
  disc.ellipse(cx, cy, r, r * 0.92, 0, 0, Math.PI * 2);
  castShadow(ctx, disc, r * 0.22, r * 0.18, 0.22, 0.6);
  // Caustic: the lens focuses light into a bright crescent on the shadow side
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.filter = `blur(${r * 0.1}px)`;
  const c = ctx.createRadialGradient(cx + r * 0.35, cy + r * 0.5, 0, cx + r * 0.35, cy + r * 0.5, r * 0.5);
  c.addColorStop(0, "rgba(255,248,230,0.45)");
  c.addColorStop(1, "rgba(255,248,230,0)");
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.35, cy + r * 0.5, r * 0.55, r * 0.3, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Refraction: the backdrop magnified 1.25× inside the glass
  ctx.save();
  ctx.clip(disc);
  const m = 1.25;
  ctx.drawImage(src, cx - (cx * m), cy - (cy * m), w * m, h * m);
  const body = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r);
  body.addColorStop(0, "rgba(255,255,255,0.28)");
  body.addColorStop(0.6, shade(wall, -0.1, 0.06));
  body.addColorStop(0.9, shade(wall, -0.45, 0.35));
  body.addColorStop(1, "rgba(30,60,60,0.55)");
  ctx.fillStyle = body;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
  // Edge: the ground glass edge catches light on the upper left, greenish like real crown glass
  ctx.save();
  ctx.lineWidth = Math.max(2, r * 0.06);
  const e = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  e.addColorStop(0, "rgba(235,255,250,0.9)");
  e.addColorStop(0.5, "rgba(120,160,150,0.5)");
  e.addColorStop(1, "rgba(40,70,65,0.8)");
  ctx.strokeStyle = e;
  ctx.stroke(disc);
  // Specular highlights
  ctx.filter = `blur(${r * 0.02}px)`;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.42, cy - r * 0.42, r * 0.16, r * 0.07, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.48, cy + r * 0.38, r * 0.08, r * 0.03, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ---------- phoropter ---------- */
function drawPhoropter(ctx: Ctx, w: number, h: number, zoom: number) {
  const s = Math.min(w / 3, h / 2) * zoom;
  const cx = w / 2;
  const cy = h * 0.52;
  const body = "#23262e";
  const R = s * 0.62;
  const L = { x: cx - s * 0.78, y: cy };
  const Rr = { x: cx + s * 0.78, y: cy };
  const outline = new Path2D();
  outline.arc(L.x, L.y, R, 0, Math.PI * 2);
  outline.moveTo(Rr.x + R, Rr.y);
  outline.arc(Rr.x, Rr.y, R, 0, Math.PI * 2);
  outline.rect(cx - s * 0.3, cy - s * 0.95, s * 0.6, s * 0.7);
  outline.rect(cx - s * 0.06, cy - s * 1.6, s * 0.12, s * 0.7);
  castShadow(ctx, outline, s * 0.22, s * 0.16, 0.35);

  const shadeFill = (x: number, y: number, rad: number, base: string) => {
    const g = ctx.createRadialGradient(x + LIGHT.x * rad * 0.5, y + LIGHT.y * rad * 0.5, rad * 0.05, x, y, rad * 1.05);
    g.addColorStop(0, shade(base, 0.38));
    g.addColorStop(0.55, base);
    g.addColorStop(1, shade(base, -0.6));
    return g;
  };
  // Stem and bridge housing
  ctx.fillStyle = shadeFill(cx, cy - s * 1.2, s * 0.4, "#3a3e48");
  ctx.fillRect(cx - s * 0.06, cy - s * 1.6, s * 0.12, s * 0.7);
  ctx.fillStyle = shadeFill(cx, cy - s * 0.6, s * 0.5, body);
  ctx.beginPath();
  ctx.roundRect(cx - s * 0.32, cy - s * 0.95, s * 0.64, s * 0.74, s * 0.08);
  ctx.fill();

  for (const p of [L, Rr]) {
    // Housing
    ctx.fillStyle = shadeFill(p.x, p.y, R, body);
    ctx.beginPath();
    ctx.arc(p.x, p.y, R, 0, Math.PI * 2);
    ctx.fill();
    // Knurled lens wheel: ticks shaded by their angle to the light
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const lit = 0.5 + 0.5 * -(Math.cos(a) * LIGHT.x + Math.sin(a) * LIGHT.y);
      ctx.strokeStyle = `rgba(255,255,255,${0.05 + lit * 0.35})`;
      ctx.lineWidth = Math.max(1, s * 0.012);
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(a) * R * 0.8, p.y + Math.sin(a) * R * 0.8);
      ctx.lineTo(p.x + Math.cos(a) * R * 0.93, p.y + Math.sin(a) * R * 0.93);
      ctx.stroke();
    }
    // Scale ring
    ctx.fillStyle = shadeFill(p.x, p.y, R * 0.75, "#d9dde3");
    ctx.beginPath();
    ctx.arc(p.x, p.y, R * 0.74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shadeFill(p.x, p.y, R * 0.6, "#2b2f38");
    ctx.beginPath();
    ctx.arc(p.x, p.y, R * 0.56, 0, Math.PI * 2);
    ctx.fill();
    // Aperture with a lens glint
    const ap = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R * 0.3);
    ap.addColorStop(0, "#0b1224");
    ap.addColorStop(0.8, "#1c2a4a");
    ap.addColorStop(1, "#05070d");
    ctx.fillStyle = ap;
    ctx.beginPath();
    ctx.arc(p.x, p.y, R * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.ellipse(p.x - R * 0.1, p.y - R * 0.12, R * 0.08, R * 0.035, -0.7, 0, Math.PI * 2);
    ctx.fill();
    // Small dials
    for (const [dx, dy] of [[0.62, -0.62], [-0.68, 0.55]]) {
      const kx = p.x + dx * R * (p === L ? -1 : 1);
      const ky = p.y + dy * R;
      ctx.fillStyle = shadeFill(kx, ky, R * 0.16, "#4a4f5c");
      ctx.beginPath();
      ctx.arc(kx, ky, R * 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Draws one scene into the canvas at w × h device pixels */
export function drawScene(canvas: HTMLCanvasElement, media: SceneMedia, w: number, h: number) {
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const wall = cssVar(BACKDROP_VAR[media.backdrop], "#c9d6e6");
  const zoom = media.zoom ?? 1;
  const horizon = media.kind === "phoropter" ? 0.82 : media.kind === "lens" ? 0.42 : 0.38;
  drawBackdrop(ctx, w, h, wall, horizon);
  if (media.kind === "frames") drawFrames(ctx, w, h, media.shape ?? "round", media.finish ?? "tortoise", zoom, wall);
  else if (media.kind === "lens") {
    const copy = document.createElement("canvas");
    copy.width = w;
    copy.height = h;
    copy.getContext("2d")!.drawImage(canvas, 0, 0);
    drawLens(ctx, w, h, zoom, wall, copy);
  } else drawPhoropter(ctx, w, h, zoom);
  finish(ctx, w, h);
  return canvas;
}

/** Draws a media slot into a canvas of the given size: a scene, or a photo cropped to cover */
export async function mediaToCanvas(media: Media, w: number, h: number): Promise<HTMLCanvasElement> {
  const c = document.createElement("canvas");
  if (media.type === "scene") return drawScene(c, media, w, h);
  c.width = w;
  c.height = h;
  const img = new Image();
  img.src = media.src;
  await img.decode();
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * s;
  const ih = img.naturalHeight * s;
  c.getContext("2d")!.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
  return c;
}

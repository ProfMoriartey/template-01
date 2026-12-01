import { getGL, program, texture, uniforms } from "@/lib/gl";
import { clamp, cssColor } from "@/lib/math";
import { pointer } from "@/lib/pointer";

/*
 * The hero's character field.
 *
 * 1. Each symbol frame (tumbling E, Landolt C, letters) is drawn large on a hidden Canvas 2D,
 *    fitted to 95% of the screen width and at most 72% of its height.
 * 2. A grid is walked over that drawing. Step X = 0.6 × charSize × spacing and
 *    step Y = 1.1 × charSize × spacing (8.28 × 15.18 px at 1440 wide). Every grid point inside
 *    the drawing becomes one particle, drawn as a tiny chart letter.
 * 3. A vertex shader moves each particle: a flag wave across the text, then a push away from the
 *    pointer that falls off in a straight line to zero at RADIUS.
 * 4. Two passes, both added to the screen: a soft gaussian halo 3.2× the letter size (the glow),
 *    then the sharp letter itself.
 */
export const FIELD = {
  charSize: 12, // CSS px at 1440 wide; × screenScale below that (never under 0.6)
  spacing: 1.15,
  radius: 314.15, // pointer falloff radius, CSS px × screenScale
  strength: 61.2 * 1.5, // push at the centre: 91.8 px × screenScale
  swell: 0.08, // letters near the pointer grow 8% at most…
  swellCap: 1.09, // …and never past 1.09×, so neighbours (8.28 px apart) never touch
  flagAmplitude: 32.35,
  flagSpeed: 3.56,
  flagFrequency: 1.2286,
  enter: 1.6, // s, first appearance
  swapGrow: 0.5, // s, regrow when the symbol changes
  spread: 0.4, // how staggered the growth is (0 = all at once)
  halo: 3.6, // halo size relative to the letter
  haloAlpha: 0.16,
};

const VS = `#version 300 es
in vec2 aPos;
in float aSeed;
in float aGlyph;
uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform float uPresence;
uniform float uSpread;
uniform vec3 uMouse;      // x, y, on
uniform float uRadius;
uniform float uStrength;
uniform float uSwell;
uniform float uSwellCap;
uniform float uSize;
uniform vec3 uFlag;       // amplitude, speed, frequency
uniform vec2 uBounds;     // minX, width
uniform float uHalo;      // 0 = letter pass, else halo scale
out float vGlyph;
out float vGrow;
void main() {
  vec2 p = aPos;
  float u = (p.x - uBounds.x) / max(uBounds.y, 1.0);
  float A = uFlag.x, s = uTime * uFlag.y, f = uFlag.z;
  p.y += sin(u * f * 10.0 - s) * A + sin(u * f * 20.0 + s * 1.3) * A * 0.3;
  p.x += cos(u * f * 8.0 - s * 0.8) * A * 0.2;

  float near = 0.0;
  if (uMouse.z > 0.5) {
    vec2 d = p - uMouse.xy;
    float l = length(d);
    if (l < uRadius && l > 0.001) {
      near = 1.0 - l / uRadius;
      p += d / l * near * uStrength;
    }
  }

  float grow = clamp((uPresence - aSeed * (1.0 - uSpread)) / uSpread, 0.0, 1.0);
  grow = 1.0 - (1.0 - grow) * (1.0 - grow);
  float swell = min(1.0 + near * uSwell, uSwellCap);
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
  gl_PointSize = uSize * grow * swell * uDpr * (uHalo > 0.0 ? uHalo : 1.0);
  if (grow <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vGlyph = aGlyph;
  vGrow = grow;
}`;

const FS = `#version 300 es
precision highp float;
in float vGlyph;
in float vGrow;
uniform sampler2D uAtlas;
uniform float uCols;
uniform vec3 uColor;
uniform float uGain;
uniform float uHalo;
uniform float uHaloAlpha;
out vec4 outColor;
void main() {
  vec2 pc = gl_PointCoord;
  if (uHalo > 0.0) {
    float d = length(pc - 0.5) * 2.0;
    float a = exp(-4.0 * d * d) * uHaloAlpha * uGain * vGrow;
    outColor = vec4(uColor * a, a);
    return;
  }
  vec2 uv = vec2((vGlyph + pc.x) / uCols, pc.y);
  float a = texture(uAtlas, uv).a;
  vec3 c = mix(uColor, vec3(1.0), 0.18) * min(uGain, 1.6);
  outColor = vec4(c * a, a);
}`;

type Token = { kind: "E" | "C" | "char"; dir: string; ch: string; sprite: string };

function parse(tok: string): Token {
  if (/^[EC][<>^v]$/.test(tok)) return { kind: tok[0] as "E" | "C", dir: tok[1], ch: tok[0], sprite: tok[0] };
  return { kind: "char", dir: "", ch: tok, sprite: tok.toUpperCase() };
}

const ROT: Record<string, number> = { ">": 0, v: Math.PI / 2, "<": Math.PI, "^": -Math.PI / 2 };

/** Snellen E (5 × 5 units, open side `dir`) or Landolt C (gap one unit wide, at `dir`) */
function drawOptotype(ctx: CanvasRenderingContext2D, t: Token, x: number, cy: number, S: number) {
  const u = S / 5;
  ctx.save();
  ctx.translate(x + S / 2, cy);
  ctx.rotate(ROT[t.dir] ?? 0);
  ctx.beginPath();
  if (t.kind === "E") {
    // Spine on the left, three arms reaching right (opening to the right before rotation)
    ctx.rect(-S / 2, -S / 2, u, S);
    for (const row of [0, 2, 4]) ctx.rect(-S / 2, -S / 2 + row * u, S, u);
    ctx.fill();
  } else {
    ctx.arc(0, 0, S / 2, 0, Math.PI * 2);
    ctx.arc(0, 0, S / 2 - u, 0, Math.PI * 2, true);
    ctx.fill("evenodd");
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillRect(0, -u / 2, S / 2 + 2, u);
  }
  ctx.restore();
}

type Frame = { positions: Float32Array; seeds: Float32Array; glyphs: Float32Array; count: number; minX: number; width: number };

export class GlyphField {
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null>;
  private vao: WebGLVertexArrayObject;
  private buffers: WebGLBuffer[];
  private atlas: WebGLTexture;
  private cols: number;
  private spriteIndex = new Map<string, number>();
  private frames: Token[][];
  private built: (Frame | null)[] = [];
  private gains: number[] = [];
  private current = -1;
  private count = 0;
  private bounds = [0, 1];
  private w = 0;
  private h = 0;
  private dpr = 1;
  private start = performance.now() / 1000;
  private textStart = 0;
  private swapAt = -10;
  private raf = 0;
  private running = false;
  private color: [number, number, number];
  /** 0 → 1 as the hero scrolls away; the particles shrink away over the first 0.8 of it */
  exit = 0;
  /** Pause the symbol cycle (reduced motion) */
  still = false;

  constructor(
    private canvas: HTMLCanvasElement,
    symbols: string[][],
    private interval: number,
  ) {
    const gl = getGL(canvas);
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;
    this.frames = symbols.map((f) => f.map(parse));
    this.prog = program(gl, VS, FS);
    this.u = uniforms(gl, this.prog, [
      "uRes", "uDpr", "uTime", "uPresence", "uSpread", "uMouse", "uRadius", "uStrength", "uSwell", "uSwellCap",
      "uSize", "uFlag", "uBounds", "uHalo", "uAtlas", "uCols", "uColor", "uGain", "uHaloAlpha",
    ] as const);
    this.color = cssColor("--glow", "#9fdcff");

    // Atlas: one 64 px cell per sprite letter, white, with a stroke behind the fill (bolder at small size)
    const sprites = [...new Set(this.frames.flat().map((t) => t.sprite))];
    sprites.forEach((s, i) => this.spriteIndex.set(s, i));
    this.cols = sprites.length;
    const a = document.createElement("canvas");
    a.width = 64 * this.cols;
    a.height = 64;
    const ac = a.getContext("2d")!;
    const mono = getComputedStyle(document.body).fontFamily;
    ac.font = `500 50px ${mono}`;
    ac.textAlign = "center";
    ac.textBaseline = "middle";
    ac.fillStyle = ac.strokeStyle = "#fff";
    ac.lineWidth = 3.2;
    ac.lineJoin = "round";
    sprites.forEach((s, i) => {
      ac.strokeText(s, i * 64 + 32, 34);
      ac.fillText(s, i * 64 + 32, 34);
    });
    this.atlas = texture(gl, a);

    this.vao = gl.createVertexArray()!;
    this.buffers = [gl.createBuffer()!, gl.createBuffer()!, gl.createBuffer()!];
    gl.bindVertexArray(this.vao);
    const attrs = [["aPos", 2], ["aSeed", 1], ["aGlyph", 1]] as const;
    attrs.forEach(([name, size], i) => {
      const loc = gl.getAttribLocation(this.prog, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[i]);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    });
    gl.bindVertexArray(null);
    this.resize();
  }

  private get screenScale() {
    return clamp(this.w / 1440, 0.6, 1);
  }
  private get charSize() {
    return FIELD.charSize * this.screenScale * (this.w < 768 ? 1.25 : 1);
  }

  /** Draws one frame on a hidden canvas and keeps the grid points that land on ink */
  private build(index: number): Frame {
    const tokens = this.frames[index];
    const { w: W, h: H } = this;
    const c = document.createElement("canvas");
    c.width = Math.ceil(W);
    c.height = Math.ceil(H);
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    const display = getComputedStyle(document.documentElement).getPropertyValue("--font-archivo").trim() || "Arial";
    // Width of each token at S = 100 (optotypes are square; letters use the display face, cap height = S)
    ctx.font = `800 ${100 / 0.72}px ${display}, Arial, sans-serif`;
    const ratio = tokens.map((t) => (t.kind === "char" ? ctx.measureText(t.ch).width / 100 : 1));
    const gap = 0.14;
    const S = Math.min((0.95 * W) / (ratio.reduce((a, b) => a + b, 0) + gap * (tokens.length - 1)), 0.72 * H);
    const total = ratio.reduce((a, b) => a + b * S, 0) + gap * S * (tokens.length - 1);
    let x = (W - total) / 2;
    const cy = H / 2;
    const ranges: [number, number][] = [];
    ctx.fillStyle = "#fff";
    ctx.font = `800 ${S / 0.72}px ${display}, Arial, sans-serif`;
    ctx.textBaseline = "alphabetic";
    tokens.forEach((t, i) => {
      const tw = ratio[i] * S;
      if (t.kind === "char") ctx.fillText(t.ch, x, cy + S / 2);
      else drawOptotype(ctx, t, x, cy, S);
      ranges.push([x, x + tw]);
      x += tw + gap * S;
    });

    const cs = this.charSize;
    const sx = 0.6 * cs * FIELD.spacing;
    const sy = 1.1 * cs * FIELD.spacing;
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    const pos: number[] = [];
    const glyph: number[] = [];
    const top = cy - S / 2 - S * 0.1;
    for (let py = top + sy / 2; py < cy + S / 2 + S * 0.1; py += sy) {
      const iy = Math.round(py);
      if (iy < 0 || iy >= c.height) continue;
      for (let px = ranges[0][0] + sx / 2; px < ranges[ranges.length - 1][1]; px += sx) {
        const ix = Math.round(px);
        if (ix < 0 || ix >= c.width || data[(iy * c.width + ix) * 4 + 3] < 128) continue;
        const ti = ranges.findIndex(([a, b]) => px >= a - 1 && px <= b + 1);
        pos.push(px, py);
        glyph.push(this.spriteIndex.get(tokens[Math.max(0, ti)].sprite) ?? 0);
      }
    }
    const count = glyph.length;
    return {
      positions: new Float32Array(pos),
      seeds: Float32Array.from({ length: count }, Math.random),
      glyphs: new Float32Array(glyph),
      count,
      minX: ranges[0][0],
      width: ranges[ranges.length - 1][1] - ranges[0][0],
    };
  }

  private show(index: number) {
    const gl = this.gl;
    const f = (this.built[index] ??= this.build(index));
    this.current = index;
    this.count = f.count;
    this.bounds = [f.minX, f.width];
    [f.positions, f.seeds, f.glyphs].forEach((arr, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[i]);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    });
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, r.width);
    this.h = Math.max(1, r.height);
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    // Brightness balance: thin symbols get more gain so every frame glows about the same
    this.built = this.frames.map((_, i) => this.build(i));
    const max = Math.max(...this.built.map((f) => f!.count));
    this.gains = this.built.map((f) => clamp(Math.pow(max / Math.max(1, f!.count), 0.5), 1, 2.2));
    this.show(Math.max(0, this.current));
    this.textStart = this.now();
  }

  private now() {
    return performance.now() / 1000 - this.start;
  }

  setRunning(on: boolean) {
    if (on === this.running) return;
    this.running = on;
    if (on) this.raf = requestAnimationFrame(this.frame);
    else cancelAnimationFrame(this.raf);
  }

  /** One frame (also used to draw a single still frame under reduced motion) */
  draw() {
    const gl = this.gl;
    const t = this.now();
    if (!this.still) {
      const idx = Math.floor(t / this.interval) % this.frames.length;
      if (idx !== this.current) {
        this.show(idx);
        this.textStart = t;
        this.swapAt = t;
      }
    }
    const entered = this.still ? 1 : clamp(t / FIELD.enter);
    const swapped = clamp((t - this.swapAt) / FIELD.swapGrow);
    const presence = Math.min(entered, swapped, 1 - clamp(this.exit / 0.8));
    const ss = this.screenScale;
    const mouseOn = pointer.active && this.exit < 0.5 ? 1 : 0;
    const rect = this.canvas.getBoundingClientRect();

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (presence <= 0 || !this.count) return;
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    const u = this.u;
    gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform1f(u.uDpr, this.dpr);
    gl.uniform1f(u.uTime, this.still ? 0 : t - this.textStart);
    gl.uniform1f(u.uPresence, presence);
    gl.uniform1f(u.uSpread, FIELD.spread);
    gl.uniform3f(u.uMouse, pointer.x - rect.left, pointer.y - rect.top, mouseOn);
    gl.uniform1f(u.uRadius, FIELD.radius * ss);
    gl.uniform1f(u.uStrength, FIELD.strength * ss);
    gl.uniform1f(u.uSwell, FIELD.swell);
    gl.uniform1f(u.uSwellCap, FIELD.swellCap);
    gl.uniform1f(u.uSize, this.charSize);
    gl.uniform3f(u.uFlag, this.still ? 0 : FIELD.flagAmplitude * ss, FIELD.flagSpeed, FIELD.flagFrequency);
    gl.uniform2f(u.uBounds, this.bounds[0], this.bounds[1]);
    gl.uniform1i(u.uAtlas, 0);
    gl.uniform1f(u.uCols, this.cols);
    gl.uniform3f(u.uColor, ...this.color);
    gl.uniform1f(u.uGain, this.gains[this.current] ?? 1);
    gl.uniform1f(u.uHaloAlpha, FIELD.haloAlpha);
    gl.uniform1f(u.uHalo, FIELD.halo);
    gl.drawArrays(gl.POINTS, 0, this.count);
    gl.uniform1f(u.uHalo, 0);
    gl.drawArrays(gl.POINTS, 0, this.count);
    gl.bindVertexArray(null);
  }

  private frame = () => {
    if (!this.running) return;
    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  };

  /** Frees GPU objects. The context itself is kept, so a remount on the same canvas works. */
  dispose() {
    this.setRunning(false);
    const gl = this.gl;
    this.buffers.forEach((b) => gl.deleteBuffer(b));
    gl.deleteVertexArray(this.vao);
    gl.deleteTexture(this.atlas);
    gl.deleteProgram(this.prog);
  }
}

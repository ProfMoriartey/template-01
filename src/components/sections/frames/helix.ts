import { getGL, perspective, program, texture, uniforms } from "@/lib/gl";
import { clamp, cssColor } from "@/lib/math";

/*
 * The frame wall: cards wrapped around a horizontal cylinder, laid on a slanted strip so they
 * spiral across the screen (a helix). Scrolling slides every card along the strip.
 *
 *   card      cardH = min(0.28·H, 0.6·W / 1.6), cardW = 1.6·cardH, mesh 32 × 12
 *   strip     along = (i − position)·step + x, step = cardW·1.3
 *   helix     the strip is turned by the lead angle L (53°, 42° on phones):
 *             axial = along·cos L − y·sin L, around = along·sin L + y·cos L
 *   cylinder  radius R = cardH / rad(arc), arc 105° (131° on phones): one card covers 105° of it
 *             final = (axial, sin(around/R)·r, cos(around/R)·r)
 *   life      r gains a slow ripple (17 px per 300 px of card) and swells 3% with scroll speed;
 *             speed also bends each card's top and bottom edges
 *   hover     the hovered card peels flat toward the camera, left edge first, over 0.6 s;
 *             others dim to 35% and a band through its middle opens onto the marquee
 */
export const HELIX = {
  step: 0.7, // screens of scroll per card
  hold: 0.15, // extra screens at the end
  cardHeight: 0.28,
  ratio: 1.6,
  arc: 105,
  arcPhone: 131,
  lead: 53,
  leadPhone: 42,
  gap: 0.3,
  fov: 70,
  follow: 0.3,
  back: 0.12,
  wave: 17,
  bend: 1.2,
  marqueeSpeed: 61, // px/s
  hoverScale: 1.6,
  hoverPeel: 0.5,
  hoverDim: 0.35,
  hoverBand: 28, // px
  hoverMaxSpeed: 2, // cards/s; hover is off above this
};

const VS = `#version 300 es
in vec2 aPos;
in vec2 aUv;
uniform mat4 uProj;
uniform float uCam;
uniform float uOffset;
uniform float uStep;
uniform float uLead;
uniform float uRadius;
uniform float uHeight;
uniform float uTime;
uniform float uVel;
uniform float uWave;
uniform float uBend;
uniform float uHover;
uniform float uFocus;
uniform vec2 uFlat;
uniform float uPeel;
out vec2 vUv;
out float vHover;
void main() {
  vUv = aUv;
  float edge = aPos.y / uHeight;
  float along = uOffset * uStep + aPos.x + uVel * uBend * uStep * edge * edge * 0.24;
  float axial = along * cos(uLead) - aPos.y * sin(uLead);
  float around = along * sin(uLead) + aPos.y * cos(uLead);
  float ripple = sin(along / uStep * 1.7 + uTime * 0.9) * 0.6 + sin(edge * 5.0 - uTime * 0.7) * 0.4;
  float r = uRadius + ripple * uWave + abs(uVel) * uBend * uRadius * 0.03;
  float a = around / uRadius;
  vec3 p = vec3(axial, sin(a) * r, cos(a) * r);
  float h = clamp(uHover * (1.0 + uPeel) - aUv.x * uPeel, 0.0, 1.0);
  h = h * h * (3.0 - 2.0 * h);
  vHover = h;
  p = mix(p, vec3(uFocus + aPos.x * uFlat.x, aPos.y * uFlat.x, uFlat.y), h);
  gl_Position = uProj * vec4(p.xy, p.z - uCam, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 vUv;
in float vHover;
uniform sampler2D uMap;
uniform float uLoaded;
uniform vec3 uBlank;
uniform float uBack;
uniform float uDim;
uniform vec3 uGround;
uniform vec2 uSlit;
uniform float uPick;
uniform float uId;
out vec4 outColor;
void main() {
  if (uPick > 0.5) { outColor = vec4(uId, 0.0, 0.0, 1.0); return; }
  vec3 c = mix(uBlank, texture(uMap, vec2(vUv.x, 1.0 - vUv.y)).rgb, uLoaded);
  if (!gl_FrontFacing) c *= mix(uBack, 1.0, vHover);
  c *= mix(uDim, 1.0, vHover);
  if (abs(gl_FragCoord.y - uSlit.x) < uSlit.y * smoothstep(0.5, 1.0, vHover)) c = uGround;
  outColor = vec4(c, 1.0);
}`;

/** Marquee: a flat textured band at z = 0, scrolled sideways by offsetting its texture */
const MVS = `#version 300 es
in vec2 aPos;
uniform vec4 uRect; // x, y, w, h in clip space
out vec2 vUv;
void main() {
  vUv = aPos;
  gl_Position = vec4(uRect.xy + aPos * uRect.zw, 0.5, 1.0);
}`;
const MFS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uMap;
uniform float uShift;
uniform float uRepeat;
uniform float uAlpha;
out vec4 outColor;
void main() {
  vec4 t = texture(uMap, vec2(fract(vUv.x * uRepeat + uShift), 1.0 - vUv.y));
  outColor = t * uAlpha;
}`;

type Card = { hover: number; tex: WebGLTexture | null; loaded: number };

export class Helix {
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private mprog: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null>;
  private mu: Record<string, WebGLUniformLocation | null>;
  private vao: WebGLVertexArrayObject;
  private mvao: WebGLVertexArrayObject;
  private bufs: WebGLBuffer[] = [];
  private meshBufs: WebGLBuffer[] = [];
  private indexCount = 0;
  private pickFbo: WebGLFramebuffer;
  private pickTex: WebGLTexture;
  private pickDepth: WebGLRenderbuffer;
  private pickW = 1;
  private pickH = 1;
  private marquees: { tex: WebGLTexture; width: number }[] = [];
  cards: Card[];
  /** Smoothed card position (0 = first card centred) and its speed in cards per second */
  position = 0;
  velocity = 0;
  time = 0;
  dim = 1;
  focus = -1;
  /** Marquee swap: from → to, f 0 → 1, direction ±1 */
  swap = { from: 0, to: 0, f: 1, dir: 1 };
  marqueeShift = 0;
  metrics = { W: 1, H: 1, cardW: 1, cardH: 1, radius: 1, cam: 1, depth: 1, scale: 1, flatZ: 0, step: 1, lead: 0, line: 20, dpr: 1 };
  private colors: { blank: [number, number, number]; ground: [number, number, number] };

  constructor(private canvas: HTMLCanvasElement, count: number) {
    const gl = getGL(canvas, { antialias: true, alpha: false });
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;
    this.prog = program(gl, VS, FS);
    this.mprog = program(gl, MVS, MFS);
    this.u = uniforms(gl, this.prog, [
      "uProj", "uCam", "uOffset", "uStep", "uLead", "uRadius", "uHeight", "uTime", "uVel", "uWave", "uBend", "uHover", "uFocus",
      "uFlat", "uPeel", "uMap", "uLoaded", "uBlank", "uBack", "uDim", "uGround", "uSlit", "uPick", "uId",
    ] as const);
    this.mu = uniforms(gl, this.mprog, ["uRect", "uMap", "uShift", "uRepeat", "uAlpha"] as const);
    this.colors = { blank: cssColor("--night-raised", "#161d3a"), ground: cssColor("--night", "#0c1226") };
    this.cards = Array.from({ length: count }, () => ({ hover: 0, tex: null, loaded: 0 }));

    this.vao = gl.createVertexArray()!;
    this.mvao = gl.createVertexArray()!;
    gl.bindVertexArray(this.mvao);
    const mb = gl.createBuffer()!;
    this.bufs.push(mb);
    gl.bindBuffer(gl.ARRAY_BUFFER, mb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const ml = gl.getAttribLocation(this.mprog, "aPos");
    gl.enableVertexAttribArray(ml);
    gl.vertexAttribPointer(ml, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this.pickFbo = gl.createFramebuffer()!;
    this.pickTex = texture(gl, null);
    this.pickDepth = gl.createRenderbuffer()!;
  }

  /** Lays the helix out for the stage size. Returns the metrics. */
  layout(W: number, H: number, phone: boolean) {
    const gl = this.gl;
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    const cardH = Math.min(H * HELIX.cardHeight, (0.6 * W) / HELIX.ratio);
    const cardW = cardH * HELIX.ratio;
    const arc = phone ? HELIX.arcPhone : HELIX.arc;
    const radius = cardH / ((arc * Math.PI) / 180);
    const cam = H / 2 / Math.tan((HELIX.fov * Math.PI) / 360);
    const wave = HELIX.wave * (cardH / 300);
    const flatZ = Math.min(radius + wave + 0.05 * cardH, 0.6 * cam);
    const depth = (cam - flatZ) / cam;
    const scale = Math.min(HELIX.hoverScale, (0.9 * W) / cardW, (0.8 * H) / cardH);
    this.metrics = {
      W, H, cardW, cardH, radius, cam, depth, scale, flatZ, dpr,
      step: cardW * (1 + HELIX.gap),
      lead: (((phone ? HELIX.leadPhone : HELIX.lead) * Math.PI) / 180),
      line: Math.max(16, Math.round(H * 0.024)),
    };
    // Card mesh: 32 × 12 segments
    const sx = 32, sy = 12;
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= sy; j++)
      for (let i = 0; i <= sx; i++) {
        pos.push((i / sx - 0.5) * cardW, (j / sy - 0.5) * cardH);
        uv.push(i / sx, j / sy);
      }
    for (let j = 0; j < sy; j++)
      for (let i = 0; i < sx; i++) {
        const a = j * (sx + 1) + i;
        idx.push(a, a + 1, a + sx + 1, a + 1, a + sx + 2, a + sx + 1);
      }
    this.indexCount = idx.length;
    this.meshBufs.forEach((b) => gl.deleteBuffer(b));
    this.meshBufs = [];
    gl.bindVertexArray(this.vao);
    const add = (data: ArrayBufferView, target: number) => {
      const b = gl.createBuffer()!;
      this.meshBufs.push(b);
      gl.bindBuffer(target, b);
      gl.bufferData(target, data, gl.STATIC_DRAW);
      return b;
    };
    add(new Float32Array(pos), gl.ARRAY_BUFFER);
    const pl = gl.getAttribLocation(this.prog, "aPos");
    gl.enableVertexAttribArray(pl);
    gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
    add(new Float32Array(uv), gl.ARRAY_BUFFER);
    const ul = gl.getAttribLocation(this.prog, "aUv");
    gl.enableVertexAttribArray(ul);
    gl.vertexAttribPointer(ul, 2, gl.FLOAT, false, 0, 0);
    add(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER);
    gl.bindVertexArray(null);

    // Picking target at a quarter of the canvas size
    this.pickW = Math.max(1, Math.round(W / 4));
    this.pickH = Math.max(1, Math.round(H / 4));
    gl.bindTexture(gl.TEXTURE_2D, this.pickTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.pickW, this.pickH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.pickDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, this.pickW, this.pickH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.pickTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.pickDepth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return this.metrics;
  }

  setCardImage(i: number, source: TexImageSource) {
    const c = this.cards[i];
    if (c.tex) this.gl.deleteTexture(c.tex);
    c.tex = texture(this.gl, source, { mipmap: true });
    c.loaded = 1;
  }

  /** Marquee texture: one line of text, drawn once per collection */
  setMarquees(canvases: HTMLCanvasElement[]) {
    this.marquees.forEach((m) => this.gl.deleteTexture(m.tex));
    this.marquees = canvases.map((c) => ({ tex: texture(this.gl, c, { repeat: true }), width: c.width / this.metrics.dpr }));
  }

  /** Screen x of card i's centre, and where it lands when flattened for hover */
  focusBox(i: number) {
    const m = this.metrics;
    const c = (i - this.position) * m.step;
    const d = Math.cos((c * Math.sin(m.lead)) / m.radius) * m.radius;
    const slot = (c * Math.cos(m.lead) * m.cam) / (m.cam - d);
    const halfW = (m.cardW * m.scale) / 2;
    const limit = Math.max(m.W / 2 - halfW - 16, 0);
    return { x: clamp(slot, -limit, limit), slot, halfW, halfH: (m.cardH * m.scale) / 2 };
  }

  private drawCards(pick: boolean) {
    const gl = this.gl;
    const m = this.metrics;
    const u = this.u;
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.uniformMatrix4fv(u.uProj, false, perspective(HELIX.fov, m.W / m.H, 1, m.cam + 4 * m.radius + 2000));
    gl.uniform1f(u.uCam, m.cam);
    gl.uniform1f(u.uStep, m.step);
    gl.uniform1f(u.uLead, m.lead);
    gl.uniform1f(u.uRadius, m.radius);
    gl.uniform1f(u.uHeight, m.cardH);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uVel, this.velocity);
    gl.uniform1f(u.uWave, HELIX.wave * (m.cardH / 300));
    gl.uniform1f(u.uBend, HELIX.bend);
    gl.uniform2f(u.uFlat, m.scale * m.depth, m.flatZ);
    gl.uniform1f(u.uPeel, HELIX.hoverPeel);
    gl.uniform3f(u.uBlank, ...this.colors.blank);
    gl.uniform3f(u.uGround, ...this.colors.ground);
    gl.uniform1f(u.uBack, HELIX.back);
    gl.uniform1f(u.uDim, this.dim);
    gl.uniform2f(u.uSlit, this.canvas.height / 2, (HELIX.hoverBand * m.dpr) / 2);
    gl.uniform1f(u.uPick, pick ? 1 : 0);
    gl.uniform1i(u.uMap, 0);
    gl.activeTexture(gl.TEXTURE0);
    const focusX = this.focus >= 0 ? this.focusBox(this.focus).x * m.depth : 0;
    this.cards.forEach((c, i) => {
      const off = i - this.position;
      if (Math.abs(off) > 8 && c.hover === 0) return;
      gl.uniform1f(u.uOffset, off);
      gl.uniform1f(u.uHover, pick ? 0 : c.hover);
      gl.uniform1f(u.uFocus, i === this.focus ? focusX : 0);
      gl.uniform1f(u.uId, (i + 1) / 255);
      gl.uniform1f(u.uLoaded, c.loaded);
      gl.bindTexture(gl.TEXTURE_2D, c.tex);
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    });
  }

  private drawMarquee(index: number, yOffset: number, alpha: number, overlay: boolean) {
    const gl = this.gl;
    const mq = this.marquees[index];
    if (!mq || alpha <= 0) return;
    const m = this.metrics;
    gl.useProgram(this.mprog);
    gl.bindVertexArray(this.mvao);
    const h = (m.line / m.H) * 2;
    gl.uniform4f(this.mu.uRect, -1, -h / 2 + (yOffset / m.H) * 2, 2, h);
    gl.uniform1i(this.mu.uMap, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, mq.tex);
    gl.uniform1f(this.mu.uRepeat, m.W / mq.width);
    gl.uniform1f(this.mu.uShift, this.marqueeShift / mq.width);
    gl.uniform1f(this.mu.uAlpha, alpha);
    if (overlay) gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.DEPTH_TEST);
  }

  render() {
    const gl = this.gl;
    const m = this.metrics;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(...this.colors.ground, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    this.drawCards(false);

    // Marquee band through the middle: hidden by cards in front, visible between them.
    // When the active collection changes, the old line rolls out and the new one rolls in.
    const band = Math.ceil(m.line * m.dpr);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, Math.round(this.canvas.height / 2 - band / 2), this.canvas.width, band);
    const { from, to, f, dir } = this.swap;
    if (f < 1) this.drawMarquee(from, dir * f * m.line, 1, false);
    this.drawMarquee(to, -dir * (1 - f) * m.line, 1, false);
    // Over the hovered card: the same line drawn on top, only inside the card and its open band
    const fc = this.focus >= 0 ? this.cards[this.focus] : null;
    const show = fc ? clamp((fc.hover - 0.5) / 0.5) : 0;
    if (fc && show > 0) {
      const b = this.focusBox(this.focus);
      const x0 = Math.round((m.W / 2 + b.x - b.halfW) * m.dpr);
      gl.scissor(Math.max(0, x0), Math.round(this.canvas.height / 2 - band / 2), Math.round(b.halfW * 2 * m.dpr), band);
      this.drawMarquee(to, 0, show, true);
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  /** Index of the card under a point (CSS px in the canvas), or -1 */
  pick(x: number, y: number) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickFbo);
    gl.viewport(0, 0, this.pickW, this.pickH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    this.drawCards(true);
    const px = new Uint8Array(4);
    const fx = clamp(Math.floor((x / this.metrics.W) * this.pickW), 0, this.pickW - 1);
    const fy = clamp(Math.floor((1 - y / this.metrics.H) * this.pickH), 0, this.pickH - 1);
    gl.readPixels(fx, fy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return px[3] ? px[0] - 1 : -1;
  }

  /** Frees GPU objects; the context is kept so a remount on the same canvas works */
  dispose() {
    const gl = this.gl;
    [...this.bufs, ...this.meshBufs].forEach((b) => gl.deleteBuffer(b));
    this.cards.forEach((c) => c.tex && gl.deleteTexture(c.tex));
    this.marquees.forEach((m) => gl.deleteTexture(m.tex));
    gl.deleteTexture(this.pickTex);
    gl.deleteRenderbuffer(this.pickDepth);
    gl.deleteFramebuffer(this.pickFbo);
    gl.deleteVertexArray(this.vao);
    gl.deleteVertexArray(this.mvao);
    gl.deleteProgram(this.prog);
    gl.deleteProgram(this.mprog);
  }
}

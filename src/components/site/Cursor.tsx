"use client";

import { useEffect, useRef } from "react";
import { getGL, program, uniforms } from "@/lib/gl";
import { gsap } from "@/lib/gsap";
import { cssColor } from "@/lib/math";
import { pointer } from "@/lib/pointer";
import styles from "./Cursor.module.css";

/*
 * Drawn cursor plus a soft light that follows it (mouse and trackpad only).
 *
 * The light is one full-screen fragment shader at half resolution. Brightness is a gaussian
 * exp(-4 r²) around a short segment from `head` to `tail`: the head chases the pointer with a
 * 0.15 s time constant and the tail chases the head, so fast moves stretch the light slightly.
 * The shader stops drawing once everything has settled.
 */
const LIGHT = { radius: 320, intensity: 0.14, delay: 0.15, trail: 0.06, resolution: 0.5 };

const VS = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
uniform vec3 uColor;
uniform float uScale;
uniform vec2 uHead;
uniform vec2 uTail;
uniform float uRadius;
uniform float uAlpha;
out vec4 outColor;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
void main() {
  vec2 p = gl_FragCoord.xy / uScale;
  vec2 seg = uTail - uHead;
  float along = clamp(dot(p - uHead, seg) / max(dot(seg, seg), 0.0001), 0.0, 1.0);
  float stretch = along * clamp(length(seg) / uRadius, 0.0, 1.0);
  float reach = length(p - uHead - seg * along) / (uRadius * mix(1.0, 0.6, stretch));
  float light = exp(-4.0 * reach * reach) * mix(1.0, 0.4, stretch);
  float a = light * uAlpha;
  float grain = (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  outColor = vec4(uColor * a + grain, a);
}`;

export function Cursor() {
  const arrow = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const el = arrow.current!;
    const cv = canvas.current!;
    const gl = getGL(cv);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let prog: WebGLProgram | null = null;
    let buf: WebGLBuffer | null = null;
    let u: Record<string, WebGLUniformLocation | null> = {};
    const head = { x: 0, y: 0 };
    const tail = { x: 0, y: 0 };
    let level = 0;
    let H = innerHeight;
    let color = cssColor("--light", "#5d7dff");

    if (gl) {
      prog = program(gl, VS, FS);
      u = uniforms(gl, prog, ["uColor", "uScale", "uHead", "uTail", "uRadius", "uAlpha"] as const);
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    }
    const resize = () => {
      H = innerHeight;
      cv.width = Math.round(innerWidth * LIGHT.resolution);
      cv.height = Math.round(innerHeight * LIGHT.resolution);
      color = cssColor("--light", "#5d7dff");
    };
    resize();
    window.addEventListener("resize", resize);

    const hoverables = "a, button, [data-hover], [role='button']";
    const over = (e: PointerEvent) => {
      el.dataset.link = (e.target as Element).closest?.(hoverables) ? "true" : "false";
    };
    document.addEventListener("pointerover", over);
    const down = () => (el.dataset.down = "true");
    const up = () => (el.dataset.down = "false");
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);

    const tick = (_: number, deltaMs: number) => {
      const dt = Math.min(deltaMs / 1000, 0.1);
      el.style.transform = `translate(${pointer.x}px, ${pointer.y}px)`;
      el.style.opacity = pointer.active ? "1" : "0";
      if (!gl || !prog || reduced) return;
      const target = pointer.active ? 1 : 0;
      const px = pointer.x;
      const py = H - pointer.y;
      if (level < 0.01) {
        head.x = tail.x = px;
        head.y = tail.y = py;
      }
      const kh = 1 - Math.exp(-dt / LIGHT.delay);
      const kt = 1 - Math.exp(-dt / LIGHT.trail);
      head.x += (px - head.x) * kh;
      head.y += (py - head.y) * kh;
      tail.x += (head.x - tail.x) * kt;
      tail.y += (head.y - tail.y) * kt;
      level += (target - level) * (1 - Math.exp(-dt / 0.25));
      const settled = Math.hypot(px - head.x, py - head.y) < 0.1 && Math.hypot(head.x - tail.x, head.y - tail.y) < 0.1 && Math.abs(target - level) < 0.002;
      if (settled && cv.dataset.settled === "true") return;
      cv.dataset.settled = settled ? "true" : "false";
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const loc = gl.getAttribLocation(prog, "aPos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.uniform3f(u.uColor, ...color);
      gl.uniform1f(u.uScale, LIGHT.resolution);
      gl.uniform2f(u.uHead, head.x, head.y);
      gl.uniform2f(u.uTail, tail.x, tail.y);
      gl.uniform1f(u.uRadius, LIGHT.radius);
      gl.uniform1f(u.uAlpha, LIGHT.intensity * level);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    gsap.ticker.add(tick);

    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("resize", resize);
      document.removeEventListener("pointerover", over);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      if (gl) {
        gl.deleteBuffer(buf);
        gl.deleteProgram(prog);
      }
    };
  }, []);

  return (
    <>
      <canvas ref={canvas} className={styles.light} aria-hidden="true" />
      <div ref={arrow} className={styles.cursor} aria-hidden="true" data-link="false">
        <svg width="22" height="22" viewBox="0 0 22 22">
          <path d="M2 2 L20 9 L11.5 11.5 L9 20 Z" />
        </svg>
      </div>
    </>
  );
}

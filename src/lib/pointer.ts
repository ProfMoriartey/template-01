/**
 * One shared pointer position for every effect (character field, cursor light, eyes, helix).
 * Coordinates are CSS pixels in the viewport. `active` stays false until the first real move,
 * so effects rest in their idle pose on load and on touch screens.
 */
export const pointer = { x: -9999, y: -9999, active: false, fine: false };

let started = false;
export function trackPointer() {
  if (started || typeof window === "undefined") return;
  started = true;
  pointer.fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const move = (e: PointerEvent) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  };
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerdown", move, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => (pointer.active = false));
}

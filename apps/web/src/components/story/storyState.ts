/**
 * Scroll-driven state shared between GSAP (writer) and the 3D scene (reader, every frame).
 * A plain mutable object: React re-renders would be far too slow for per-frame scroll values.
 */
export const storyState = {
  /** Rush-hour chapter progress: 0 = 5:30 PM calm, 1 = 6:30 PM jammed. */
  rush: 0,
  /** Anti-herd chapter: people walking in (0..1). */
  walk: 0,
  /** Anti-herd chapter: 0 = normal app, 1 = Bheed. */
  mode: 0,
  /** Which part of the diorama the camera frames. */
  scene: 'street' as 'street' | 'gates',
};

/** Clamp and remap: where `x` sits between `from` and `to`, as 0..1. */
export function band(x: number, from: number, to: number): number {
  return Math.min(1, Math.max(0, (x - from) / (to - from)));
}

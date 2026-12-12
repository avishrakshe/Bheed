import type { Transition, Variants } from 'framer-motion';

/** The app's one easing curve: quick out, long settle. */
export const ease = [0.22, 1, 0.36, 1] as const;

/** Soft spring used for sheets, the tab pill and selection markers. */
export const spring: Transition = { type: 'spring', stiffness: 420, damping: 38, mass: 0.9 };

/**
 * Scroll reveal: a block rises and fades in the first time it scrolls into view.
 * Spread it on a motion element: <motion.div {...reveal}>.
 */
export const reveal = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.12 },
  transition: { duration: 0.6, ease },
} as const;

/** The same reveal for the i-th item of a list or carousel, a beat after the one before. */
export function revealAt(i: number, axis: 'x' | 'y' = 'y') {
  return {
    initial: { opacity: 0, [axis]: axis === 'x' ? 36 : 22 },
    whileInView: { opacity: 1, [axis]: 0 },
    viewport: { once: true, amount: 0.2 },
    transition: { duration: 0.55, ease, delay: Math.min(i, 6) * 0.05 },
  } as const;
}

/** Tab switch: a short fade and slide toward the side the new tab lives on. */
export const screenVariants: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 24 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir * -24 }),
};

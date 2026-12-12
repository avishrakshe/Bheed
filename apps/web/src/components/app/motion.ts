import type { Transition, Variants } from 'framer-motion';

/** Soft spring used for sheets and the tab pill. */
export const spring: Transition = { type: 'spring', stiffness: 420, damping: 38, mass: 0.9 };

/** Sections no longer animate into view: content is simply there. Kept as a no-op spread. */
export const reveal = {} as const;

/** Tab switch: a short fade and slide toward the side the new tab lives on. */
export const screenVariants: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 20 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir * -20 }),
};

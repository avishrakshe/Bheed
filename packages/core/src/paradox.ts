/**
 * The weekend paradox (El Farol Bar problem): when everyone expects a crowd, everyone stays home.
 * Comparing committed plans with what a slot normally gets catches that day early.
 */

export type ParadoxBadge = 'quieter' | 'busier';

/** Below this many plans + views for the day there is not enough evidence to call it. */
export const PARADOX_MIN_EVIDENCE = 8;
/** Slots that normally get fewer plans than this (3 AM at the beach) are never flagged. */
export const PARADOX_MIN_TYPICAL = 2;

export interface ParadoxInput {
  weekend: boolean;
  plansForSlot: number;
  /** Seeded expectation: typicalPlansPeak × baseline for the slot. */
  typicalPlansForSlot: number;
  /** Plans + views across the whole day at this place. */
  dayEvidence: number;
}

/** intentRatio = plans for the slot ÷ plans it typically gets. */
export function paradoxBadge(input: ParadoxInput): ParadoxBadge | null {
  if (input.dayEvidence < PARADOX_MIN_EVIDENCE) return null;
  if (input.typicalPlansForSlot < PARADOX_MIN_TYPICAL) return null;
  const ratio = input.plansForSlot / input.typicalPlansForSlot;
  if (input.weekend && ratio < 0.6) return 'quieter';
  if (ratio > 1.4) return 'busier';
  return null;
}

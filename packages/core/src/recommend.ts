import { hashToUnit } from './hash';

export interface Candidate<T> {
  value: T;
  /** Predicted occupancy (or crowd score) for this option, 0..1. */
  occ: number;
  /** Minutes between this option and what the person asked for. */
  offsetMins: number;
}

export interface Weighted<T> extends Candidate<T> {
  weight: number;
  /** Share of all weight, 0..1: the chance a random person is sent here. */
  share: number;
}

/** room² × closeness: favours slots with space left, but never ignores what was asked for. */
export function candidateWeight(occ: number, offsetMins: number, flexMins: number): number {
  const room = Math.max(0.02, 1 - occ);
  const closeness = Math.max(0.05, 1 - Math.abs(offsetMins) / (flexMins + 30));
  return room * room * closeness;
}

/** Every weight is strictly positive, so shares are well defined for any non-empty list. */
export function weighCandidates<T>(
  candidates: readonly Candidate<T>[],
  flexMins: number,
): Weighted<T>[] {
  const scored = candidates.map((c) => ({
    ...c,
    weight: candidateWeight(c.occ, c.offsetMins, flexMins),
  }));
  const total = scored.reduce((sum, c) => sum + c.weight, 0);
  return scored.map((c) => ({ ...c, share: c.weight / total }));
}

/**
 * Anti-herd pick. A weighted sample, never argmax: argmax sends everyone to the same "best"
 * slot and makes it the worst one. The sample is seeded by a hash, so one person keeps getting
 * the same advice while different people are spread in proportion to the room each slot has.
 */
export function recommend<T>(
  candidates: readonly Candidate<T>[],
  flexMins: number,
  seed: string,
): Weighted<T> | null {
  const weighted = weighCandidates(candidates, flexMins);
  const last = weighted[weighted.length - 1];
  if (!last) return null;
  const target = hashToUnit(seed);
  let cumulative = 0;
  const picked = weighted.slice(0, -1).find((option) => {
    cumulative += option.share;
    return target < cumulative;
  });
  return picked ?? last;
}

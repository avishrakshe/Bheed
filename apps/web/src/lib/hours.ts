import type { CrowdLevel } from '@bheed/core';

/** One day of Bheed's forecast for a place: the 48 half-hour slots from midnight. */
export interface DayForecast {
  occ: readonly number[];
  level: readonly CrowdLevel[];
}

/** What a slot shows: Bheed's crowd level, or closed (a forecast of exactly 0 means closed). */
export type SlotState = 'quiet' | 'busy' | 'packed' | 'avoid' | 'closed';

const STATE: Record<CrowdLevel, SlotState> = {
  seats_likely: 'quiet',
  standing_room: 'busy',
  packed: 'packed',
  avoid: 'avoid',
};

export function slotState(day: DayForecast, slot: number): SlotState {
  const occ = day.occ[slot] ?? 0;
  const level = day.level[slot];
  if (occ <= 0 || !level) return 'closed';
  return STATE[level];
}

/** "20:30" (or a slot key ending in it) to its slot index, 41. */
export function slotOf(time: string): number {
  const hhmm = time.slice(-5);
  const h = Number(hhmm.slice(0, 2));
  const m = Number(hhmm.slice(3, 5));
  return h * 2 + (m >= 30 ? 1 : 0);
}

function parts(slot: number): { h12: number; m: number; ap: 'AM' | 'PM' } {
  const mins = (((slot * 30) % 1440) + 1440) % 1440;
  const h = Math.floor(mins / 60);
  return { h12: h % 12 || 12, m: mins % 60, ap: h < 12 ? 'AM' : 'PM' };
}

/** "8 PM", "8:30 PM", "12 PM". */
export function clock(slot: number): string {
  const { h12, m, ap } = parts(slot);
  return `${h12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${ap}`;
}

/** A span of slots, end exclusive: "6–8 PM", "11 AM–1 PM". */
export function span(start: number, end: number): string {
  const a = parts(start);
  const b = parts(end);
  const left = `${a.h12}${a.m ? `:${String(a.m).padStart(2, '0')}` : ''}`;
  return a.ap === b.ap ? `${left}–${clock(end)}` : `${clock(start)}–${clock(end)}`;
}

/** Runs of packed (or worse) slots between two slots, end exclusive. */
export function packedRuns(day: DayForecast, from = 12, to = 48): [number, number][] {
  const runs: [number, number][] = [];
  let start = -1;
  for (let s = from; s <= to; s++) {
    const state = s < to ? slotState(day, s) : 'closed';
    const packed = state === 'packed' || state === 'avoid';
    if (packed && start < 0) start = s;
    if (!packed && start >= 0) {
      runs.push([start, s]);
      start = -1;
    }
  }
  return runs;
}

/**
 * The open slot with the lowest forecast between two slots; the earliest wins a tie. A step of 2
 * looks only at whole hours, to match a strip drawn one bar per hour.
 */
export function quietest(day: DayForecast, from = 12, to = 46, step: 1 | 2 = 1): number | null {
  let best: number | null = null;
  for (let s = from; s < to; s += step) {
    if (slotState(day, s) === 'closed') continue;
    if (best === null || (day.occ[s] ?? 1) < (day.occ[best] ?? 1)) best = s;
  }
  return best;
}

/** The busiest open slot between two slots. */
export function busiest(day: DayForecast, from = 12, to = 48): number | null {
  let best: number | null = null;
  for (let s = from; s < to; s++) {
    if (slotState(day, s) === 'closed') continue;
    if (best === null || (day.occ[s] ?? 0) > (day.occ[best] ?? 0)) best = s;
  }
  return best;
}

/** A short plain-English reading of the day: "Packed 6–8 PM. Quietest at 11 AM." */
export function describeDay(day: DayForecast, from = 12, to = 48, step: 1 | 2 = 1): string {
  const runs = packedRuns(day, from, to);
  const peak = busiest(day, from, to);
  const calm = quietest(day, from, Math.min(to, 46), step);
  const busy =
    runs.length > 0
      ? `Packed ${runs.map(([a, b]) => span(a, b)).join(' and ')}.`
      : peak !== null
        ? `Busiest around ${clock(peak)}.`
        : 'Closed all day.';
  return calm !== null ? `${busy} Quietest at ${clock(calm)}.` : busy;
}

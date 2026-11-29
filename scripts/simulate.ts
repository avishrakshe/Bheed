/**
 * Herd vs anti-herd: 150 people all want Juhu Beach at 6 PM on a Saturday.
 *
 *  (a) "Normal app": everyone is shown the same least-crowded slot, so everyone goes there.
 *  (b) Bheed: each person gets a weighted anti-herd pick, and every pick feeds back into the
 *      forecast the next person sees.
 *
 * Prints the peak occupancy of both and writes apps/web/src/data/simulation.json, which the
 * site's proof chapter and the demo use.
 *
 *   pnpm simulate
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  addSlots,
  CALM_CONTEXT,
  EMPTY_COUNTERS,
  forecastOccupancy,
  recommend,
  slotIndex,
  slotTimeLabel,
  type Counters,
  type SlotKey,
} from '@bheed/core';
import { getPlace } from '@bheed/data';

const USERS = 150;
const FLEX_MINS = 60;
const DESIRED: SlotKey = '2026-11-28T18:00'; // a Saturday
const OUTPUT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../apps/web/src/data/simulation.json',
);

const found = getPlace('juhu-beach');
if (!found) throw new Error('juhu-beach missing from @bheed/data');
const juhu = found;

const offsets = [-2, -1, 0, 1, 2];
const slots = offsets.map((k) => addSlots(DESIRED, k));
const baseOf = (slot: SlotKey): number =>
  forecastOccupancy(juhu, slot, CALM_CONTEXT, EMPTY_COUNTERS).occ;

/** What people actually experience: the baseline crowd plus everyone the app sent there. */
function outcome(goers: readonly number[]): { slot: SlotKey; goers: number; occ: number }[] {
  return slots.map((slot, i) => {
    const count = goers[i] ?? 0;
    return { slot, goers: count, occ: Math.min(1, baseOf(slot) + count / juhu.appCapacity) };
  });
}

const peakOf = (rows: { occ: number }[]): number => Math.max(...rows.map((r) => r.occ));
const round3 = (x: number): number => Math.round(x * 1000) / 1000;

// (a) Normal app: one answer for everyone.
const leastCrowded = slots.reduce((best, slot) => (baseOf(slot) < baseOf(best) ? slot : best));
const normalGoers = slots.map((slot) => (slot === leastCrowded ? USERS : 0));
const normal = outcome(normalGoers);

// (b) Bheed: weighted anti-herd picks with feedback.
const counters: Counters[] = slots.map(() => ({ ...EMPTY_COUNTERS }));
const assignments: number[] = [];
for (let user = 0; user < USERS; user++) {
  const candidates = slots.map((slot, i) => ({
    value: i,
    occ: forecastOccupancy(juhu, slot, CALM_CONTEXT, counters[i] as Counters).occ,
    offsetMins: (offsets[i] as number) * 30,
  }));
  const pick = recommend(candidates, FLEX_MINS, `sim-user-${user}|${DESIRED}`);
  if (!pick) throw new Error('no candidate slots');
  (counters[pick.value] as Counters).assigned += 1;
  (counters[offsets.indexOf(0)] as Counters).views += 1;
  assignments.push(pick.value);
}
const bheedGoers = slots.map((_, i) => assignments.filter((a) => a === i).length);
const bheed = outcome(bheedGoers);

const label = (slot: SlotKey): string => slotTimeLabel(slotIndex(slot));
const result = {
  scenario: {
    place: juhu.name,
    desired: DESIRED,
    users: USERS,
    flexMins: FLEX_MINS,
    appCapacity: juhu.appCapacity,
  },
  slots: slots.map((slot) => ({ slot, label: label(slot), base: round3(baseOf(slot)) })),
  normal: {
    pick: label(leastCrowded),
    perSlot: normal.map((r) => ({ ...r, occ: round3(r.occ) })),
    peak: round3(peakOf(normal)),
  },
  bheed: {
    perSlot: bheed.map((r) => ({ ...r, occ: round3(r.occ) })),
    peak: round3(peakOf(bheed)),
    assignments,
  },
};

mkdirSync(dirname(OUTPUT), { recursive: true });
writeFileSync(OUTPUT, `${JSON.stringify(result, null, 2)}\n`);

const pct = (x: number): string => `${Math.round(x * 100)}%`;
console.log(`${USERS} people want ${juhu.name} at ${label(DESIRED)} on Saturday\n`);
console.log('slot   base   normal app        bheed');
result.slots.forEach((s, i) => {
  const n = result.normal.perSlot[i];
  const b = result.bheed.perSlot[i];
  if (!n || !b) return;
  console.log(
    `${s.label}  ${pct(s.base).padStart(4)}   ${String(n.goers).padStart(3)} → ${pct(n.occ).padStart(4)}     ${String(b.goers).padStart(3)} → ${pct(b.occ).padStart(4)}`,
  );
});
console.log(
  `\nPeak occupancy: normal app ${pct(result.normal.peak)} → Bheed ${pct(result.bheed.peak)}`,
);
console.log(`Wrote ${OUTPUT}`);

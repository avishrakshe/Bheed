import type { Lang } from './i18n';
import { interpolate } from './i18n/interpolate';
import { NUDGE_LINES, type Line, type Slot } from './nudgeLines';

export type NudgeMode = 'half' | 'hourly' | 'few' | 'off';
export const NUDGE_MODES: readonly NudgeMode[] = ['half', 'hourly', 'few', 'off'];

export interface Nudge {
  id: number;
  title: string;
  body: string;
  at: Date;
  placeId: string | null;
}

/** Hours of the day, 9 AM to 9 PM (9.5 is 9:30): nobody wants a joke at 3 AM. */
const HOURS: Record<NudgeMode, readonly number[]> = {
  half: Array.from({ length: 25 }, (_, i) => 9 + i / 2),
  hourly: [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
  few: [9, 13, 18],
  off: [],
};
/** When a real hidden gem is suggested instead, the best hours first. */
const PLACE_HOURS: Record<NudgeMode, readonly number[]> = {
  half: [11.5, 15.5, 19.5, 9.5, 13.5, 17.5, 10.5, 14.5, 18.5, 12.5, 16.5, 20.5],
  hourly: [18, 11, 15, 20],
  few: [18],
  off: [],
};
/** Where there are few hidden gems, the same one is not brought up all day. */
const SAME_PLACE_A_DAY = 2;
/** "Close by" is only funny when it is. */
const NEAR_KM = 20;
const NEAR_A_DAY = 3;
/** When weekend plans come up, Thursday to Saturday. */
const WEEKEND_HOURS: readonly number[] = [13, 17, 19];
const WEEKEND_DAYS = 3;
/** Planned again whenever the app opens. Someone who stays away this long is left alone. */
const DAYS = 7;
/** Not while the person has just had the app open. */
const QUIET_MS = 10 * 60_000;
const HALF_HOUR_MS = 30 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

/** A steady mix: places are listed area by area, and three gates of one town in a day is dull. */
export function mixed<T extends { id: string }>(places: readonly T[]): T[] {
  const key = (id: string) => {
    let hash = 7;
    for (const char of id) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
    return Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d) >>> 0;
  };
  return [...places].sort((a, b) => key(a.id) - key(b.id));
}

export interface NudgePlace {
  id: string;
  name: string;
  /** How far it is from the person, when that is known. */
  km?: number;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Goes through the lines and, one step on after each full round, meets every line with every place. */
function pair(lines: readonly Line[], places: readonly NudgePlace[], turn: number) {
  const round = (lines.length * places.length) / gcd(lines.length, places.length);
  return {
    line: lines[turn % lines.length],
    place: places[(turn + Math.floor(turn / round)) % places.length],
  };
}

const slotOf = (hour: number): Slot =>
  hour < 12 ? 'morning' : hour < 16 ? 'noon' : hour < 19 ? 'evening' : 'night';

/**
 * The notifications for the coming week. The line for an hour depends only on the date, so planning
 * again changes nothing. A line comes back only after all the others of its kind, which takes a week,
 * and one about places comes back with another place until every pair has been used.
 */
export function planNudges({
  now,
  mode,
  lang,
  city,
  places,
}: {
  now: Date;
  mode: NudgeMode;
  lang: Lang;
  city: string;
  places: readonly NudgePlace[];
}): Nudge[] {
  const lines = NUDGE_LINES[lang];
  const hours = HOURS[mode];
  const gemHours = PLACE_HOURS[mode].slice(0, places.length * SAME_PLACE_A_DAY);
  const close = places.filter((p) => p.km !== undefined && p.km <= NEAR_KM);
  const nearHours = gemHours.slice(0, Math.min(NEAR_A_DAY, close.length));
  const placeHours = gemHours.slice(nearHours.length);
  const weekendHours = hours.filter((h) => WEEKEND_HOURS.includes(h));
  const plan: Nudge[] = [];
  for (let d = 0; d < DAYS; d++) {
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
    const day = Math.round(
      Date.UTC(midnight.getFullYear(), midnight.getMonth(), midnight.getDate()) / DAY_MS,
    );
    for (const hour of hours) {
      const at = new Date(
        midnight.getFullYear(),
        midnight.getMonth(),
        midnight.getDate(),
        0,
        hour * 60,
      );
      if (at.getTime() < now.getTime() + QUIET_MS) continue;
      let line: Line | undefined;
      let place: NudgePlace | undefined;
      if (nearHours.includes(hour)) {
        const turn = day * nearHours.length + nearHours.indexOf(hour);
        ({ line, place } = pair(lines.near, close, turn));
      } else if (placeHours.includes(hour)) {
        const turn = day * placeHours.length + placeHours.indexOf(hour);
        ({ line, place } = pair(lines.place, places, turn));
      } else if (day % 7 < WEEKEND_DAYS && weekendHours.includes(hour)) {
        // Day 0 was a Thursday.
        const turn =
          (Math.floor(day / 7) * WEEKEND_DAYS + (day % 7)) * weekendHours.length +
          weekendHours.indexOf(hour);
        line = lines.weekend[turn % lines.weekend.length];
      } else {
        const slot = slotOf(hour);
        const same = hours.filter((h) => slotOf(h) === slot && !gemHours.includes(h));
        const turn = day * same.length + same.indexOf(hour);
        line = lines[slot][turn % lines[slot].length];
      }
      if (!line) continue;
      const vars = {
        city,
        place: place?.name ?? '',
        km: Math.max(1, Math.round(place?.km ?? 0)),
      };
      plan.push({
        id: Math.floor(at.getTime() / HALF_HOUR_MS),
        title: interpolate(line[0], vars),
        body: interpolate(line[1], vars),
        at,
        placeId: place?.id ?? null,
      });
    }
  }
  return plan;
}

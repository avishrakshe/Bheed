import type { Lang } from './i18n';
import { interpolate } from './i18n/interpolate';
import { NUDGE_LINES, type Slot } from './nudgeLines';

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
/** These hours suggest a real hidden gem of the person's city instead. */
const PLACE_HOURS: readonly number[] = [11, 13.5, 15, 18, 20];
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

const slotOf = (hour: number): Slot =>
  hour < 12 ? 'morning' : hour < 16 ? 'noon' : hour < 19 ? 'evening' : 'night';

/**
 * The notifications for the coming week. The line for an hour depends only on the date, so planning
 * again changes nothing, and a line comes back only after all the others of its part of the day.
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
  places: readonly { id: string; name: string }[];
}): Nudge[] {
  const lines = NUDGE_LINES[lang];
  const hours = HOURS[mode];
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
      const aboutPlace = places.length > 0 && PLACE_HOURS.includes(hour);
      const kind = aboutPlace ? 'place' : slotOf(hour);
      const same = hours.filter((h) =>
        aboutPlace
          ? PLACE_HOURS.includes(h)
          : slotOf(h) === kind && !(places.length > 0 && PLACE_HOURS.includes(h)),
      );
      const turn = day * same.length + same.indexOf(hour);
      const line = lines[kind][turn % lines[kind].length];
      if (!line) continue;
      const place = aboutPlace ? places[turn % places.length] : undefined;
      const vars = { city, place: place?.name ?? '' };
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

import { slotDate, slotKeyAt, addSlots, type CrowdLevel, type SlotKey } from '@bheed/core';

/** "6:05 PM" for minutes since midnight (wraps past midnight). */
export function clockLabel(minutesOfDay: number): string {
  const m = ((Math.round(minutesOfDay) % 1440) + 1440) % 1440;
  const hours = Math.floor(m / 60);
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${String(m % 60).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`;
}

/** "6:00 PM" for a slot key like "2026-11-28T18:00". */
export function timeLabel(slot: SlotKey): string {
  return clockLabel(Number(slot.slice(11, 13)) * 60 + Number(slot.slice(14, 16)));
}

/** Arrival clock time, to the nearest 5 minutes, for a departure slot plus travel time. */
export function arrivalLabel(depart: SlotKey, travelMins: number): string {
  return clockLabel(
    Number(depart.slice(11, 13)) * 60 +
      Number(depart.slice(14, 16)) +
      Math.round(travelMins / 5) * 5,
  );
}

/** Short IST date label: "Sat 28 Nov". */
export function dateLabel(slot: SlotKey): string {
  const date = new Date(`${slotDate(slot)}T12:00:00Z`);
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

export function isToday(slot: SlotKey, now = new Date()): boolean {
  return slotDate(slot) === slotDate(slotKeyAt(now));
}

export function isTomorrow(slot: SlotKey, now = new Date()): boolean {
  return slotDate(slot) === slotDate(addSlots(slotKeyAt(now), 48));
}

export const pct = (x: number): string => `${Math.round(x * 100)}%`;

export function duration(mins: number): string {
  const m = Math.max(1, Math.round(mins));
  if (m < 60) return `${m} min`;
  const rest = m % 60;
  return rest === 0 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 60)} h ${rest} min`;
}

export const LEVEL_COLOR: Record<CrowdLevel, string> = {
  seats_likely: 'var(--local-green)',
  standing_room: 'var(--kaali-peeli)',
  packed: 'var(--dusk)',
  avoid: 'var(--avoid)',
};

/** Text colour that passes WCAG AA on each crowd colour. */
export const LEVEL_INK: Record<CrowdLevel, string> = {
  seats_likely: '#fff',
  standing_room: 'var(--ink)',
  packed: 'var(--ink)',
  avoid: '#fff',
};

/** Fill fraction for a bar, from occupancy 0..1. */
export const barHeight = (occ: number): string => `${Math.max(4, Math.round(occ * 100))}%`;

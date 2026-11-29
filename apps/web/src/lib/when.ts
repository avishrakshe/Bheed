import { addSlots, isWeekend, slotDate, slotKeyAt, type SlotKey } from '@bheed/core';

export type WhenMode = 'now' | 'today' | 'tomorrow' | 'weekend';

/** "HH:mm" options every 30 minutes. */
export const TIME_OPTIONS: string[] = Array.from(
  { length: 48 },
  (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
);

/** Next Saturday (or today, if it is already the weekend) as YYYY-MM-DD in IST. */
export function nextWeekendDate(now: Date): string {
  let slot = slotKeyAt(now);
  for (let day = 0; day < 7 && !isWeekend(slot); day++) slot = addSlots(slot, 48);
  return slotDate(slot);
}

/** The slot the person asked for. "now" is the current slot; others combine a day and a time. */
export function desiredSlot(mode: WhenMode, time: string, now: Date = new Date()): SlotKey {
  const current = slotKeyAt(now);
  switch (mode) {
    case 'now':
      return current;
    case 'today':
      return `${slotDate(current)}T${time}`;
    case 'tomorrow':
      return `${slotDate(addSlots(current, 48))}T${time}`;
    case 'weekend':
      return `${nextWeekendDate(now)}T${time}`;
  }
}

/** A sensible default leaving time: the next full half hour. */
export function defaultTime(now: Date = new Date()): string {
  return addSlots(slotKeyAt(now), 1).slice(11, 16);
}

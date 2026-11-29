import { slotDate, slotInstant, type SlotContext, type SlotKey } from '@bheed/core';
import { holidaysFor } from '@bheed/data';
import type { WeatherRecord } from './store/types';

/** IST hour key "YYYY-MM-DDTHH" used for rain lookups. */
export const hourKey = (slot: SlotKey): string => slot.slice(0, 13);

/** Weather and holiday context for a city, from the refreshed record or fixed holidays. */
export function contextLookup(
  cityId: string,
  weather: WeatherRecord | null,
): (slot: SlotKey) => SlotContext {
  return (slot) => {
    const date = slotDate(slot);
    const holidays = weather?.holidays ?? holidaysFor(cityId, slotInstant(slot).getUTCFullYear());
    return {
      rainMmPerHour: weather?.rainByHour[hourKey(slot)] ?? 0,
      holiday: holidays.includes(date),
    };
  };
}

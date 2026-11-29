/**
 * Fixed-date public holidays only. Festivals that move with the lunar calendar (Holi, Diwali,
 * Ganesh Chaturthi, Eid) are added to EXTRA_HOLIDAYS once the state gazette for the year is out,
 * so the app never guesses a date.
 */

const NATIONAL = ['01-26', '08-15', '10-02', '12-25'];

const STATE_BY_CITY: Record<string, readonly string[]> = {
  mumbai: ['05-01'], // Maharashtra Day
  pune: ['05-01'],
  bengaluru: ['11-01'], // Karnataka Rajyotsava
  delhi: [],
};

/** Gazetted movable holidays, YYYY-MM-DD, by city. */
export const EXTRA_HOLIDAYS: Record<string, readonly string[]> = {};

export function holidaysFor(cityId: string, year: number): string[] {
  const fixed = [...NATIONAL, ...(STATE_BY_CITY[cityId] ?? [])].map((md) => `${year}-${md}`);
  const extra = (EXTRA_HOLIDAYS[cityId] ?? []).filter((date) => date.startsWith(`${year}-`));
  return [...new Set([...fixed, ...extra])].sort();
}

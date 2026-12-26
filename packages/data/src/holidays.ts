import { CITIES } from './cities';

/**
 * Public holidays by state. Fixed dates repeat every year; festivals that move with the lunar
 * calendar are added to GAZETTED once the state has notified that year's list, so the app never
 * guesses a date. A year that is not listed falls back to the fixed dates.
 */

const NATIONAL = ['01-26', '08-15', '10-02', '12-25'];

const FIXED: Record<string, readonly string[]> = {
  Gujarat: [
    '01-14', // Uttarayan
    '04-14', // Ambedkar Jayanti
    '05-01', // Gujarat Day
    '10-31', // Sardar Patel Jayanti
  ],
  Maharashtra: [
    '02-19', // Shivaji Jayanti
    '04-14', // Ambedkar Jayanti
    '05-01', // Maharashtra Day
  ],
  Karnataka: ['11-01'], // Rajyotsava
};

/**
 * Movable holidays, YYYY-MM-DD.
 * 2027: Gujarat GAD notification of 4 Nov 2026 and Maharashtra GAD notification of 21 Dec 2026,
 * with dates as listed at officeholidays.com. The Eids and Muharram can shift a day with the moon.
 */
const GAZETTED: Record<string, readonly string[]> = {
  Gujarat: [
    '2027-03-06', // Maha Shivratri
    '2027-03-10', // Ramzan Eid
    '2027-03-23', // Dhuleti
    '2027-03-26', // Good Friday
    '2027-04-07', // Cheti Chand
    '2027-04-15', // Ram Navami
    '2027-04-19', // Mahavir Jayanti
    '2027-05-17', // Bakri Eid
    '2027-06-16', // Muharram
    '2027-08-17', // Raksha Bandhan
    '2027-08-25', // Janmashtami
    '2027-09-04', // Samvatsari
    '2027-10-09', // Dussehra
    '2027-10-29', // Diwali
    '2027-10-30', // Bestu Varas, the Gujarati New Year
    '2027-11-14', // Guru Nanak Jayanti
  ],
  Maharashtra: [
    '2027-03-06', // Maha Shivratri
    '2027-03-10', // Ramzan Eid
    '2027-03-23', // Holi (Dhulivandan)
    '2027-03-26', // Good Friday
    '2027-04-07', // Gudi Padwa
    '2027-04-15', // Ram Navami
    '2027-04-19', // Mahavir Jayanti
    '2027-05-17', // Bakri Eid
    '2027-05-20', // Buddha Purnima
    '2027-06-16', // Muharram
    '2027-09-04', // Ganesh Chaturthi
    '2027-10-09', // Dussehra
    '2027-10-29', // Diwali
    '2027-10-31', // Bhaubeej
    '2027-11-14', // Guru Nanak Jayanti
  ],
};

const stateOf = new Map(CITIES.map((c) => [c.id, c.state]));

export function holidaysFor(cityId: string, year: number): string[] {
  const state = stateOf.get(cityId) ?? '';
  const fixed = [...NATIONAL, ...(FIXED[state] ?? [])].map((md) => `${year}-${md}`);
  const movable = (GAZETTED[state] ?? []).filter((date) => date.startsWith(`${year}-`));
  return [...new Set([...fixed, ...movable])].sort();
}

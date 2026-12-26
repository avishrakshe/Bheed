import { epochSeconds } from '@bheed/core';
import { CITIES, holidaysFor } from '@bheed/data';
import type { Logger } from './log';
import type { Store, WeatherRecord } from './store/types';

const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast';
const WEATHER_TTL_SECONDS = 3 * 24 * 3600;
/** Cities fetched at once: polite to a free service, and easy on the table's write capacity. */
const AT_ONCE = 10;

interface OpenMeteoHourly {
  hourly?: { time?: string[]; precipitation?: (number | null)[] };
}

/** Hourly rain (mm) for the next week, keyed "YYYY-MM-DDTHH" in IST. */
export async function fetchRain(
  lat: number,
  lng: number,
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, number>> {
  const url = new URL(OPEN_METEO);
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    hourly: 'precipitation',
    timezone: 'Asia/Kolkata',
    forecast_days: '7',
  }).toString();
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Open-Meteo responded ${response.status}`);
  const data = (await response.json()) as OpenMeteoHourly;
  const times = data.hourly?.time ?? [];
  const rain = data.hourly?.precipitation ?? [];
  const byHour: Record<string, number> = {};
  times.forEach((time, i) => {
    const mm = rain[i];
    if (typeof mm === 'number' && mm > 0) byHour[time.slice(0, 13)] = mm;
  });
  return byHour;
}

/** Refresh weather and holidays for every city that is live or starter. Returns cities updated. */
export async function refreshWeather(
  store: Store,
  log: Logger,
  now: () => Date = () => new Date(),
  fetchImpl: typeof fetch = fetch,
): Promise<string[]> {
  const cities = CITIES.filter((c) => c.status !== 'coming_soon');
  const updated: string[] = [];
  const refresh = async (city: (typeof cities)[number]): Promise<void> => {
    try {
      const year = now().getUTCFullYear();
      const record: WeatherRecord = {
        rainByHour: await fetchRain(city.lat, city.lng, fetchImpl),
        holidays: [...holidaysFor(city.id, year), ...holidaysFor(city.id, year + 1)],
        updatedAt: now().toISOString(),
      };
      await store.putWeather(city.id, record, epochSeconds(now()) + WEATHER_TTL_SECONDS);
      updated.push(city.id);
    } catch (error) {
      log.warn('weather_refresh_failed', { cityId: city.id, error: String(error) });
    }
  };
  for (let i = 0; i < cities.length; i += AT_ONCE) {
    await Promise.all(cities.slice(i, i + AT_ONCE).map(refresh));
  }
  log.info('weather_refreshed', { cities: updated });
  return updated.sort();
}

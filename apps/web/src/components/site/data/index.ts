import type { CrowdLevel } from '@bheed/core';
import type { DayForecast } from '@/lib/hours';
import exampleJson from './example.json';
import forecastsJson from './forecasts.json';

/**
 * Real Bheed output, captured from the API by scripts/site-data.mjs. The website never shows a
 * crowd number that is not in these files.
 */
export type PlaceId = keyof typeof forecastsJson.places;

interface PlaceDay extends DayForecast {
  name: string;
}

const places = forecastsJson.places as unknown as Record<PlaceId, PlaceDay>;

export function forecast(id: PlaceId): PlaceDay {
  return places[id];
}

/** The forecast day, for captions: "Sunday". */
export const FORECAST_DAY = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  timeZone: 'Asia/Kolkata',
}).format(new Date(`${forecastsJson.date}T12:00:00+05:30`));

/** The day the data was captured, for the example's label: "15 December 2026". */
export const CAPTURED_ON = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
}).format(new Date(`${exampleJson.capturedAt}T12:00:00+05:30`));

interface Slot {
  slot: string;
  occ: number;
  level: CrowdLevel;
}

export interface Example {
  date: string;
  from: string;
  desired: string;
  /** The destination, with its crowd forecast for the trip's day (48 half hours from midnight). */
  destination: DayForecast & {
    id: PlaceId;
    name: string;
    atDesired: Slot | null;
    onArrival: Slot | null;
  };
  suggestion: {
    mode: string;
    corridorName: string;
    boardStop: string | null;
    alightStop: string | null;
    depart: string;
    arrive: string;
    totalMins: number;
    originLevel: CrowdLevel;
    destinationCrowd: number;
    destinationLevel: CrowdLevel;
  };
  lessCrowdedPct: number | null;
  modes: { mode: string; totalMins: number; originLevel: CrowdLevel; destinationCrowd: number }[];
}

export const EXAMPLE = exampleJson as unknown as Example;

/** The example trip's day, for captions: "Monday". */
export const TRIP_DAY = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  timeZone: 'Asia/Kolkata',
}).format(new Date(`${EXAMPLE.date}T12:00:00+05:30`));

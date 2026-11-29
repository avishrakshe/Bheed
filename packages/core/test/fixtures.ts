import type { Corridor, Counters, Curve, ForecastTarget, Place } from '../src/types';
import { EMPTY_COUNTERS } from '../src/types';

export const flat = (value: number): Curve => Array.from({ length: 48 }, () => value);

export const counters = (partial: Partial<Counters> = {}): Counters => ({
  ...EMPTY_COUNTERS,
  ...partial,
});

export const target = (overrides: Partial<ForecastTarget> = {}): ForecastTarget => ({
  id: 't',
  cityId: 'test',
  name: 'Test',
  curves: { weekday: flat(0.4), weekend: flat(0.6) },
  appCapacity: 100,
  exposure: 'transit',
  ...overrides,
});

export const beach: Place = {
  id: 'beach',
  cityId: 'test',
  name: 'Beach',
  kind: 'beach',
  lat: 19.1,
  lng: 72.82,
  curves: { weekday: flat(0.3), weekend: flat(0.5) },
  appCapacity: 100,
  exposure: 'outdoor',
  typicalPlansPeak: 20,
};

/** A straight north–south line of stops along longitude 72.84. */
export const line = (overrides: Partial<Corridor> = {}): Corridor => ({
  id: 'line',
  cityId: 'test',
  name: 'Test line: North → South',
  mode: 'local',
  stops: [
    { name: 'North', lat: 19.2, lng: 72.84 },
    { name: 'Middle', lat: 19.1, lng: 72.84 },
    { name: 'South', lat: 19.0, lng: 72.84 },
  ],
  curves: { weekday: flat(0.5), weekend: flat(0.5) },
  appCapacity: 100,
  exposure: 'transit',
  peakTags: ['office_out'],
  speedKmh: 30,
  ...overrides,
});

export const roadway = (overrides: Partial<Corridor> = {}): Corridor =>
  line({
    id: 'road',
    name: 'Test road',
    mode: 'road',
    peakTags: ['office_in', 'office_out'],
    curves: { weekday: flat(0.5), weekend: flat(0.5) },
    ...overrides,
  });

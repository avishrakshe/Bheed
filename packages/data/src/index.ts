import type { City, Corridor, ForecastTarget, Place } from '@bheed/core';
import { CITIES } from './cities';
import { CORRIDORS } from './corridors';
import { PLACES } from './places';

export { CITIES } from './cities';
export { CORRIDORS } from './corridors';
export { PLACES } from './places';
export { PROFILES, HOURS, gaussianCurve, closedOutside, type Peak } from './curves';
export { holidaysFor, EXTRA_HOLIDAYS } from './holidays';
export {
  GUJARAT,
  MUMBAI,
  MEDIA,
  HIDDEN_SPOTS,
  HIDDEN_HASHTAGS,
  getMedia,
  type Photo,
  type PlaceMedia,
} from './gujarat';

const placeById = new Map(PLACES.map((p) => [p.id, p]));
const corridorById = new Map(CORRIDORS.map((c) => [c.id, c]));
const cityById = new Map(CITIES.map((c) => [c.id, c]));

export const getCity = (id: string): City | undefined => cityById.get(id);
export const getPlace = (id: string): Place | undefined => placeById.get(id);
export const getCorridor = (id: string): Corridor | undefined => corridorById.get(id);

/** A destination or a corridor: anything with a forecast. */
export const getTarget = (id: string): ForecastTarget | undefined =>
  placeById.get(id) ?? corridorById.get(id);

export const placesIn = (cityId: string): Place[] => PLACES.filter((p) => p.cityId === cityId);
export const corridorsIn = (cityId: string): Corridor[] =>
  CORRIDORS.filter((c) => c.cityId === cityId);

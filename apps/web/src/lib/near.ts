import {
  crowdLevel,
  haversineKm,
  inWindow,
  slotIndex,
  type CrowdLevel,
  type LatLng,
  type PlaceKind,
} from '@bheed/core';
import type { MapResponse } from './api';

/**
 * What is around a person right now. Worked out on the device from the same city forecasts the map
 * uses, so the person's position is never sent anywhere for it.
 */
export interface NearPlace {
  id: string;
  cityId: string;
  name: string;
  kind: PlaceKind;
  km: number;
  occ: number;
  level: CrowdLevel;
  open: boolean;
  hidden: boolean;
  photo: MapResponse['places'][number]['photo'];
}

export interface NearRoad {
  id: string;
  name: string;
  km: number;
  occ: number;
  level: CrowdLevel;
  /** Measured just now; null when the crowd is the usual pattern for this time. */
  live: MapResponse['lines'][number]['live'];
}

export interface Nearby {
  radiusKm: number;
  /** Open and quiet, the best mix of near and empty first. */
  quiet: NearPlace[];
  /** Crowded now, the fullest first. */
  busy: NearPlace[];
  roads: NearRoad[];
  /** Lesser-known places, the nearest first, open or not. */
  lesser: NearPlace[];
}

/** The search widens until it holds enough places: 5 km in a city, up to 60 km in the hills. */
const RADII_KM = [5, 10, 25, 60];
const ENOUGH_PLACES = 8;
export const QUIET_BELOW = 0.45;
export const BUSY_FROM = 0.6;
/** Kinds nobody goes to for an outing. */
const NOT_AN_OUTING: readonly PlaceKind[] = ['station', 'stadium', 'campus'];

export function nearby(maps: readonly MapResponse[], point: LatLng): Nearby {
  const places: NearPlace[] = maps
    .flatMap((map) => {
      const slot = map.slots[0] ?? '';
      return map.places.map((p) => {
        const occ = p.occ[0] ?? 0;
        return {
          id: p.id,
          cityId: map.cityId,
          name: p.name,
          kind: p.kind,
          km: haversineKm(point, p),
          occ,
          level: crowdLevel(occ),
          open: !p.open || inWindow(slotIndex(slot), p.open),
          hidden: p.hidden,
          photo: p.photo,
        };
      });
    })
    .sort((a, b) => a.km - b.km);

  const widest = RADII_KM[RADII_KM.length - 1] as number;
  const radiusKm =
    RADII_KM.find((r) => places.filter((p) => p.km <= r).length >= ENOUGH_PLACES) ?? widest;
  const around = places.filter((p) => p.km <= radiusKm);
  const effort = (p: NearPlace) => p.occ + (p.km / radiusKm) * 0.5;

  const roads: NearRoad[] = maps
    .flatMap((map) => map.lines)
    .filter((line) => line.mode === 'road' && (line.occ[0] ?? 0) >= BUSY_FROM)
    .map((line) => ({
      id: line.id,
      name: line.name,
      km: Math.min(...line.stops.map((s) => haversineKm(point, s))),
      occ: line.occ[0] ?? 0,
      level: crowdLevel(line.occ[0] ?? 0),
      live: line.live,
    }))
    .filter((road) => road.km <= Math.max(radiusKm, 10))
    .sort((a, b) => b.occ - a.occ);

  return {
    radiusKm,
    quiet: around
      .filter((p) => p.open && p.occ < QUIET_BELOW && !NOT_AN_OUTING.includes(p.kind))
      .sort((a, b) => effort(a) - effort(b)),
    busy: around.filter((p) => p.open && p.occ >= BUSY_FROM).sort((a, b) => b.occ - a.occ),
    roads,
    lesser: places.filter((p) => p.hidden && p.km <= widest),
  };
}

/** Further than this from every city, the nearest one is of no use. */
export const NEAR_CITY_KM = 120;
/** A neighbouring city this close also has places worth showing. */
const NEIGHBOUR_KM = 70;
/** How much nearer another city has to be before the app moves on to it. */
const SWITCH_KM = 5;

/** The cities to load for a position: the nearest, then its neighbour when that is close too. */
export function citiesNear<C extends LatLng>(cities: readonly C[], point: LatLng): C[] {
  return cities
    .map((city) => ({ city, km: haversineKm(point, city) }))
    .sort((a, b) => a.km - b.km)
    .filter(({ km }, i) => (i === 0 ? km <= NEAR_CITY_KM : i === 1 && km <= NEIGHBOUR_KM))
    .map(({ city }) => city);
}

/** True when the person has clearly left `current` for `nearest`, not just crossed a midpoint. */
export function hasMovedTo(nearest: LatLng, current: LatLng | undefined, point: LatLng): boolean {
  return !current || haversineKm(point, current) - haversineKm(point, nearest) > SWITCH_KM;
}

/** "800 m", "3.4 km", "27 km". */
export function distanceLabel(km: number): string {
  if (km < 0.95) return `${Math.max(1, Math.round(km * 10)) * 100} m`;
  return `${km < 9.95 ? Math.round(km * 10) / 10 : Math.round(km)} km`;
}

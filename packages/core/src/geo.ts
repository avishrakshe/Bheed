import type { LatLng } from './types';

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number): number => (deg * Math.PI) / 180;

/** Great-circle distance in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** Index and distance of the point in `points` nearest to `from`. Assumes a non-empty list. */
export function nearest(from: LatLng, points: readonly LatLng[]): { index: number; km: number } {
  return points.reduce(
    (best, point, index) => {
      const km = haversineKm(from, point);
      return km < best.km ? { index, km } : best;
    },
    { index: -1, km: Number.POSITIVE_INFINITY },
  );
}

/** Coarse grid cell (~1 km) used to share cached routes between nearby origins. */
export function gridCell(point: LatLng): string {
  return `${point.lat.toFixed(2)},${point.lng.toFixed(2)}`;
}

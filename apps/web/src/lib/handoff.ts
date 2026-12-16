import type { LatLng, Mode } from '@bheed/core';

/**
 * Hand-offs from a journey to the apps people already ride with. Bheed only opens them: none of the
 * four has a public API, so nothing is booked, tracked or fetched on the person's behalf.
 *
 *   Uber               cab / auto. Its documented universal link carries pickup and drop, so the
 *                      ride opens ready to confirm (https://developer.uber.com/docs/deep-linking).
 *   Rapido             bike taxi, auto and cab: the way to ride a scooter without owning one.
 *   Chalo              BEST buses in Mumbai: live bus positions and the BEST bus pass.
 *   Where Is My Train  Indian Railways, including Mumbai's suburban locals: timetables and live
 *                      running status, offline.
 *
 * Rapido, Chalo and Where Is My Train publish no deep link, so they open on their home screen.
 */
export type HandoffApp = 'uber' | 'rapido' | 'chalo' | 'wimt';

export interface HandoffPoint extends LatLng {
  name: string;
}

export interface Trip {
  cityId: string;
  /** Where the trip starts; null when it is the person's current location. */
  origin: HandoffPoint | null;
  destination: HandoffPoint;
}

export interface Handoff {
  app: HandoffApp;
  /** Android package, opened directly inside the Bheed app when it is installed. */
  androidPackage: string;
  /** A link that works anywhere: Uber's universal link, otherwise the Play Store page. */
  url: string;
}

const PACKAGE: Record<HandoffApp, string> = {
  uber: 'com.ubercab',
  rapido: 'com.rapido.passenger',
  chalo: 'app.zophop',
  wimt: 'com.whereismytrain.android',
};

export const APP_NAME: Record<HandoffApp, string> = {
  uber: 'Uber',
  rapido: 'Rapido',
  chalo: 'Chalo',
  wimt: 'Where Is My Train',
};

/** Cities whose city buses Chalo tracks live (BEST, Mumbai). */
const CHALO_CITIES: ReadonlySet<string> = new Set(['mumbai']);

export const playStoreUrl = (androidPackage: string): string =>
  `https://play.google.com/store/apps/details?id=${encodeURIComponent(androidPackage)}`;

const round = (x: number): number => Math.round(x * 1e6) / 1e6;
const location = (p: HandoffPoint): string =>
  JSON.stringify({ latitude: round(p.lat), longitude: round(p.lng), addressLine1: p.name });

/**
 * Uber's universal ride-request link: opens the Uber app with the drop (and pickup) filled in, or
 * Uber's mobile site when the app is not installed.
 */
export function uberUrl(origin: HandoffPoint | null, destination: HandoffPoint): string {
  const params = new URLSearchParams();
  params.set('pickup', origin ? location(origin) : 'my_location');
  params.set('drop[0]', location(destination));
  return `https://m.uber.com/looking?${params.toString()}`;
}

/** Which app to hand a journey to, for the way Bheed suggests travelling. */
export function handoffsFor(mode: Mode, trip: Trip): Handoff[] {
  const app = (name: HandoffApp, url = playStoreUrl(PACKAGE[name])): Handoff => ({
    app: name,
    androidPackage: PACKAGE[name],
    url,
  });
  switch (mode) {
    case 'local':
      return [app('wimt')];
    case 'bus':
      return CHALO_CITIES.has(trip.cityId) ? [app('chalo')] : [];
    case 'road':
      return [app('uber', uberUrl(trip.origin, trip.destination)), app('rapido')];
    case 'bike':
      // No scooter of your own: a Rapido bike taxi is the same ride, pillion.
      return [app('rapido')];
    default:
      return [];
  }
}

const IS_MOBILE = process.env.NEXT_PUBLIC_BHEED_TARGET === 'mobile';

/**
 * Open a hand-off. In the Android app the other app is launched directly when it is installed, and
 * its Play Store page otherwise; on the web the link opens normally (Android routes Uber's link and
 * Play Store pages to the installed apps). Returns false when the browser should follow the link.
 */
export async function openHandoff(handoff: Handoff): Promise<boolean> {
  if (!IS_MOBILE) return false;
  const { AppLauncher } = await import('@capacitor/app-launcher');
  // Uber: the universal link itself (the Uber app claims it). The others: the app by package.
  const first = handoff.app === 'uber' ? handoff.url : handoff.androidPackage;
  const { completed } = await AppLauncher.openUrl({ url: first }).catch(() => ({
    completed: false,
  }));
  if (!completed) await AppLauncher.openUrl({ url: playStoreUrl(handoff.androidPackage) });
  return true;
}

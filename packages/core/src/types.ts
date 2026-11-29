/** Shared domain types. Every time value is a 30-minute slot in India Standard Time. */

export type Mode = 'local' | 'metro' | 'bus' | 'road';

export const MODES: readonly Mode[] = ['local', 'metro', 'bus', 'road'];

export type PlaceKind = 'beach' | 'mall' | 'park' | 'market' | 'temple' | 'stadium' | 'station';

/** How weather and holidays move a target's crowd. */
export type Exposure = 'transit' | 'outdoor' | 'indoor';

export type PeakTag = 'office_in' | 'office_out';

export type ReportLevel = 'seat' | 'standing' | 'packed';

export const REPORT_LEVELS: readonly ReportLevel[] = ['seat', 'standing', 'packed'];

export type CrowdLevel = 'seats_likely' | 'standing_room' | 'packed' | 'avoid';

export type Confidence = 'low' | 'medium' | 'high';

export interface LatLng {
  lat: number;
  lng: number;
}

/** 48 half-hour values in 0..1, index 0 = 00:00–00:30 IST. */
export type Curve = readonly number[];

export interface Curves {
  weekday: Curve;
  weekend: Curve;
}

/** Half-open window of slot indexes, [from, to). `to` may be smaller than `from` to wrap past midnight. */
export interface SlotWindow {
  from: number;
  to: number;
}

/** Anything Bheed forecasts: a destination or a transport corridor. */
export interface ForecastTarget {
  id: string;
  cityId: string;
  name: string;
  curves: Curves;
  /** Roughly how many app users it takes to move occupancy from empty to full in one slot. */
  appCapacity: number;
  exposure: Exposure;
}

export interface Place extends ForecastTarget, LatLng {
  kind: PlaceKind;
  /** Seeded estimate of how many "I'm going" plans a peak slot normally gets. */
  typicalPlansPeak: number;
  /** Opening hours; absent means always open. */
  open?: SlotWindow;
}

export interface Stop extends LatLng {
  name: string;
}

export interface Corridor extends ForecastTarget {
  mode: Mode;
  /** Stops in travel order. */
  stops: readonly Stop[];
  peakTags: readonly PeakTag[];
  /** Average in-vehicle speed including halts, km/h. */
  speedKmh: number;
  /** When the service runs; absent means always. */
  service?: SlotWindow;
}

export interface City extends LatLng {
  id: string;
  name: string;
  state: string;
  modes: readonly Mode[];
  status: 'live' | 'starter' | 'coming_soon';
}

/** Live counters stored per target per slot. */
export interface Counters {
  seat: number;
  standing: number;
  packed: number;
  plans: number;
  views: number;
  assigned: number;
}

export const EMPTY_COUNTERS: Readonly<Counters> = Object.freeze({
  seat: 0,
  standing: 0,
  packed: 0,
  plans: 0,
  views: 0,
  assigned: 0,
});

export interface SlotContext {
  rainMmPerHour: number;
  holiday: boolean;
}

export const CALM_CONTEXT: Readonly<SlotContext> = Object.freeze({
  rainMmPerHour: 0,
  holiday: false,
});

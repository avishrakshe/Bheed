/** Shared domain types. Every time value is a 30-minute slot in India Standard Time. */

/** Modes that run along a corridor in the data: trains, metro, buses, and roads (cab / auto). */
export type CorridorMode = 'local' | 'metro' | 'bus' | 'road';

/** Your own way of getting there, door to door, over the city's roads. */
export type PersonalMode = 'walk' | 'cycle' | 'bike' | 'car';

export type Mode = CorridorMode | PersonalMode;

export const CORRIDOR_MODES: readonly CorridorMode[] = ['local', 'metro', 'bus', 'road'];
export const PERSONAL_MODES: readonly PersonalMode[] = ['walk', 'cycle', 'bike', 'car'];
export const MODES: readonly Mode[] = [...CORRIDOR_MODES, ...PERSONAL_MODES];
/** What a journey compares when the person has not chosen: public transport and cabs. */
export const DEFAULT_MODES: readonly Mode[] = CORRIDOR_MODES;

export type PlaceKind =
  | 'beach'
  | 'mall'
  | 'park'
  | 'market'
  | 'temple'
  | 'stadium'
  | 'station'
  | 'monument'
  | 'museum'
  // Heritage Gujarat: forts and palaces, stepwells (vav), lakes, hills and forests, mosques and
  // tombs, and archaeological sites (caves, ruins, Harappan cities).
  | 'palace'
  | 'fort'
  | 'stepwell'
  | 'lake'
  | 'nature'
  | 'mosque'
  | 'heritage'
  // Universities and campuses: classes on weekdays, fests and open days at weekends.
  | 'campus';

export const PLACE_KINDS: readonly PlaceKind[] = [
  'beach',
  'mall',
  'park',
  'market',
  'temple',
  'stadium',
  'station',
  'monument',
  'museum',
  'palace',
  'fort',
  'stepwell',
  'lake',
  'nature',
  'mosque',
  'heritage',
  'campus',
];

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
  mode: CorridorMode;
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
  /** Corridor modes the city's data covers; walking, cycling, bikes and cars work everywhere. */
  modes: readonly CorridorMode[];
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

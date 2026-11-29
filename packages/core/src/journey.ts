import { haversineKm, nearest } from './geo';
import { recommend } from './recommend';
import {
  addSlots,
  inWindow,
  SLOT_MINUTES,
  slotAfterMinutes,
  slotIndex,
  slotsBetween,
  type SlotKey,
} from './slots';
import type {
  Corridor,
  LatLng,
  Mode,
  PeakTag,
  Place,
  SlotContext,
  SlotWindow,
  Stop,
} from './types';

/** Farthest we send someone to reach a boarding stop, and from the last stop to the destination. */
export const ACCESS_MAX_KM = 4;
export const EGRESS_MAX_KM = 3.5;
/** Up to this distance the first and last legs are walked; beyond it, an auto-rickshaw. */
export const WALK_MAX_KM = 1;
const WALK_KMH = 4.5;
/** Straight-line distance to street distance. */
const ROAD_DETOUR = 1.35;
/** Straight-line distance between stops to track distance. */
const TRACK_FACTOR = 1.1;
const ROAD_FREE_FLOW_KMH = 32;
/** At full congestion a road trip takes (1 + this) × its free-flow time. */
const ROAD_SLOWDOWN = 1.6;
/** Buses share the road but halt anyway, so traffic hurts them a little less than cars. */
const BUS_SLOWDOWN = 0.9;
const WAIT_MINS: Record<Mode, number> = { local: 5, metro: 4, bus: 8, road: 4 };

/** Office peaks: 8–11 AM inbound, 5:30–8:30 PM outbound. */
export const PEAK_WINDOWS: Record<PeakTag, SlotWindow> = {
  office_in: { from: 16, to: 22 },
  office_out: { from: 35, to: 41 },
};

export type ReasonCode = PeakTag | 'rain' | 'holiday';

export interface ModeRoute {
  mode: Mode;
  corridor: Corridor;
  /** Boarding and alighting stop indexes and names; null for a door-to-door road trip. */
  board: number | null;
  alight: number | null;
  boardStop: string | null;
  alightStop: string | null;
  accessKm: number;
  egressKm: number;
  rideKm: number;
}

export interface RoutePlan {
  routes: ModeRoute[];
  /** Congestion profile used for every road leg of the trip. */
  roadCorridor: Corridor | null;
}

export interface TrafficEstimate {
  minutes: number;
  freeFlowMinutes: number;
  source: 'typical' | 'live';
}

export interface TripTiming {
  accessMins: number;
  waitMins: number;
  rideMins: number;
  egressMins: number;
  totalMins: number;
  freeFlowMins: number;
}

export interface JourneyOption {
  id: string;
  mode: Mode;
  corridorId: string;
  corridorName: string;
  boardStop: string | null;
  alightStop: string | null;
  depart: SlotKey;
  arrive: SlotKey;
  timing: TripTiming;
  originLegCrowd: number;
  destinationCrowd: number;
  /** Extra time from traffic as a share of free-flow time, 0..1. */
  trafficDelayRatio: number;
  /** 0.5·origin leg crowd + 0.3·traffic delay + 0.2·destination crowd. Lower is better. */
  score: number;
  /** Average of origin-leg and destination crowd: what the person actually feels. */
  crowdIndex: number;
  reasons: ReasonCode[];
  trafficSource: TrafficEstimate['source'];
}

export interface JourneyInput {
  destination: Place;
  plan: RoutePlan;
  /** The departure the person asked for. */
  desired: SlotKey;
  /** Nothing before this slot is offered (the current slot). */
  earliest: SlotKey;
  flexMins: number;
  /** Stable per person and query, e.g. "deviceId|desired". */
  seed: string;
  occAt: (targetId: string, slot: SlotKey) => number;
  contextAt: (slot: SlotKey) => SlotContext;
  /** Optional live estimate for the door-to-door road trip. */
  roadEstimate?: (slot: SlotKey) => TrafficEstimate | undefined;
}

export interface JourneyResult {
  /** Every viable (mode × departure) pair, best score first. */
  options: JourneyOption[];
  /** One option per mode at (or nearest to) the desired departure. */
  byMode: JourneyOption[];
  suggestion: (JourneyOption & { share: number }) | null;
  /** What a "normal app" would show: the fastest option at the desired time. */
  baseline: JourneyOption | null;
  /** How much less crowded the suggestion is than the baseline, in whole percent. */
  lessCrowdedPct: number | null;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

function transitRoute(origin: LatLng, destination: LatLng, corridor: Corridor): ModeRoute | null {
  if (corridor.stops.length < 2) return null;
  const boarding = nearest(origin, corridor.stops.slice(0, -1));
  const rest = corridor.stops.slice(boarding.index + 1);
  const alighting = nearest(destination, rest);
  const board = boarding.index;
  const alight = board + 1 + alighting.index;
  if (boarding.km > ACCESS_MAX_KM || alighting.km > EGRESS_MAX_KM) return null;
  // Indexes below are in range: board ≤ length − 2 and board < alight ≤ length − 1.
  const stopAt = (i: number): Stop => corridor.stops[i] as Stop;
  let rideKm = 0;
  for (let i = board; i < alight; i++) rideKm += haversineKm(stopAt(i), stopAt(i + 1));
  return {
    mode: corridor.mode,
    corridor,
    board,
    alight,
    boardStop: stopAt(board).name,
    alightStop: stopAt(alight).name,
    accessKm: boarding.km,
    egressKm: alighting.km,
    rideKm: rideKm * TRACK_FACTOR,
  };
}

/** Pick the best corridor for each mode between two points. */
export function planRoutes(
  origin: LatLng,
  destination: LatLng,
  corridors: readonly Corridor[],
): RoutePlan {
  const roads = corridors.filter((c) => c.mode === 'road' && c.stops.length > 0);
  const midpoint = {
    lat: (origin.lat + destination.lat) / 2,
    lng: (origin.lng + destination.lng) / 2,
  };
  const roadCorridor =
    roads
      .map((corridor) => ({ corridor, km: nearest(midpoint, corridor.stops).km }))
      .sort((a, b) => a.km - b.km)[0]?.corridor ?? null;

  const best = new Map<Mode, ModeRoute>();
  for (const corridor of corridors) {
    if (corridor.mode === 'road') continue;
    const route = transitRoute(origin, destination, corridor);
    if (!route) continue;
    const current = best.get(route.mode);
    if (!current || route.accessKm + route.egressKm < current.accessKm + current.egressKm) {
      best.set(route.mode, route);
    }
  }

  const routes = [...best.values()];
  if (roadCorridor) {
    routes.push({
      mode: 'road',
      corridor: roadCorridor,
      board: null,
      alight: null,
      boardStop: null,
      alightStop: null,
      accessKm: 0,
      egressKm: 0,
      rideKm: haversineKm(origin, destination) * ROAD_DETOUR,
    });
  }
  return { routes, roadCorridor };
}

/** Typical-traffic road time: free-flow time stretched by congestion. */
export function typicalRoadMinutes(km: number, congestion: number): TrafficEstimate {
  const freeFlowMinutes = (km / ROAD_FREE_FLOW_KMH) * 60;
  return {
    minutes: freeFlowMinutes * (1 + ROAD_SLOWDOWN * clamp01(congestion)),
    freeFlowMinutes,
    source: 'typical',
  };
}

/** First or last leg: walked when short, otherwise an auto through traffic. */
function legMinutes(km: number, congestion: number): { minutes: number; free: number } {
  if (km <= WALK_MAX_KM) {
    const walk = (km / WALK_KMH) * 60;
    return { minutes: walk, free: walk };
  }
  const auto = typicalRoadMinutes(km * ROAD_DETOUR, congestion);
  return { minutes: auto.minutes, free: auto.freeFlowMinutes };
}

export function tripTiming(
  route: ModeRoute,
  congestion: number,
  roadEstimate?: TrafficEstimate,
): { timing: TripTiming; source: TrafficEstimate['source'] } {
  const wait = WAIT_MINS[route.mode];
  if (route.mode === 'road') {
    const drive = roadEstimate ?? typicalRoadMinutes(route.rideKm, congestion);
    return {
      timing: {
        accessMins: 0,
        waitMins: wait,
        rideMins: drive.minutes,
        egressMins: 0,
        totalMins: wait + drive.minutes,
        freeFlowMins: wait + drive.freeFlowMinutes,
      },
      source: drive.source,
    };
  }
  const access = legMinutes(route.accessKm, congestion);
  const egress = legMinutes(route.egressKm, congestion);
  const rideFree = (route.rideKm / route.corridor.speedKmh) * 60;
  const ride =
    route.mode === 'bus' ? rideFree * (1 + BUS_SLOWDOWN * clamp01(congestion)) : rideFree;
  return {
    timing: {
      accessMins: access.minutes,
      waitMins: wait,
      rideMins: ride,
      egressMins: egress.minutes,
      totalMins: access.minutes + wait + ride + egress.minutes,
      freeFlowMins: access.free + wait + rideFree + egress.free,
    },
    source: 'typical',
  };
}

function reasonsFor(route: ModeRoute, depart: SlotKey, context: SlotContext): ReasonCode[] {
  const index = slotIndex(depart);
  const reasons: ReasonCode[] = route.corridor.peakTags.filter((tag) =>
    inWindow(index, PEAK_WINDOWS[tag]),
  );
  if (context.rainMmPerHour >= 0.3) reasons.push('rain');
  if (context.holiday) reasons.push('holiday');
  return reasons;
}

function buildOption(input: JourneyInput, route: ModeRoute, depart: SlotKey): JourneyOption | null {
  const { destination, plan, occAt } = input;
  if (route.corridor.service && !inWindow(slotIndex(depart), route.corridor.service)) return null;
  const congestion = plan.roadCorridor ? occAt(plan.roadCorridor.id, depart) : 0;
  const live = route.mode === 'road' ? input.roadEstimate?.(depart) : undefined;
  const { timing, source } = tripTiming(route, congestion, live);
  const arrive = slotAfterMinutes(depart, timing.totalMins);
  if (destination.open && !inWindow(slotIndex(arrive), destination.open)) return null;

  const originLegCrowd = occAt(route.corridor.id, depart);
  const destinationCrowd = occAt(destination.id, arrive);
  const trafficDelayRatio = clamp01((timing.totalMins - timing.freeFlowMins) / timing.freeFlowMins);
  return {
    id: `${route.mode}@${depart}`,
    mode: route.mode,
    corridorId: route.corridor.id,
    corridorName: route.corridor.name,
    boardStop: route.boardStop,
    alightStop: route.alightStop,
    depart,
    arrive,
    timing,
    originLegCrowd,
    destinationCrowd,
    trafficDelayRatio,
    score: 0.5 * originLegCrowd + 0.3 * trafficDelayRatio + 0.2 * destinationCrowd,
    crowdIndex: (originLegCrowd + destinationCrowd) / 2,
    reasons: reasonsFor(route, depart, input.contextAt(depart)),
    trafficSource: source,
  };
}

/** Departure slots within ±flex of the desired time that have not already passed. */
export function departureSlots(desired: SlotKey, earliest: SlotKey, flexMins: number): SlotKey[] {
  const reach = Math.floor(flexMins / SLOT_MINUTES);
  const slots: SlotKey[] = [];
  for (let k = -reach; k <= reach; k++) {
    const slot = addSlots(desired, k);
    if (slotsBetween(earliest, slot) >= 0) slots.push(slot);
  }
  return slots;
}

const offsetMins = (desired: SlotKey, slot: SlotKey): number =>
  slotsBetween(desired, slot) * SLOT_MINUTES;

/** Option per mode closest to the desired departure (ties go to the earlier slot). */
function closestPerMode(options: readonly JourneyOption[], desired: SlotKey): JourneyOption[] {
  const byMode = new Map<Mode, JourneyOption>();
  for (const option of options) {
    const current = byMode.get(option.mode);
    const distance = Math.abs(offsetMins(desired, option.depart));
    if (
      !current ||
      distance < Math.abs(offsetMins(desired, current.depart)) ||
      (distance === Math.abs(offsetMins(desired, current.depart)) && option.depart < current.depart)
    ) {
      byMode.set(option.mode, option);
    }
  }
  return [...byMode.values()].sort((a, b) => a.score - b.score);
}

/**
 * Rank every (mode × departure) pair, then pick one with the anti-herd sampler so people asking
 * the same question are spread across modes and times instead of all being sent to the same one.
 */
export function composeJourney(input: JourneyInput): JourneyResult {
  const slots = departureSlots(input.desired, input.earliest, input.flexMins);
  const options = input.plan.routes
    .flatMap((route) => slots.map((slot) => buildOption(input, route, slot)))
    .filter((option): option is JourneyOption => option !== null)
    .sort((a, b) => a.score - b.score || a.timing.totalMins - b.timing.totalMins);

  const picked = recommend(
    options.map((option) => ({
      value: option,
      occ: option.score,
      offsetMins: offsetMins(input.desired, option.depart),
    })),
    input.flexMins,
    input.seed,
  );
  const suggestion = picked ? { ...picked.value, share: picked.share } : null;

  const byMode = closestPerMode(options, input.desired);
  const baseline = [...byMode].sort((a, b) => a.timing.totalMins - b.timing.totalMins)[0] ?? null;
  return {
    options,
    byMode,
    suggestion,
    baseline,
    lessCrowdedPct: lessCrowdedPct(suggestion, baseline),
  };
}

/** Below this crowd index there is no crowd worth comparing (11 PM on a Tuesday). */
export const MIN_COMPARABLE_CROWD = 0.25;

/** How much less crowded `option` is than `baseline`, in whole percent; null when not meaningful. */
export function lessCrowdedPct(
  option: Pick<JourneyOption, 'crowdIndex'> | null,
  baseline: Pick<JourneyOption, 'crowdIndex'> | null,
): number | null {
  if (!option || !baseline || baseline.crowdIndex < MIN_COMPARABLE_CROWD) return null;
  return Math.max(0, Math.round((1 - option.crowdIndex / baseline.crowdIndex) * 100));
}

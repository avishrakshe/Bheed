import { epochSeconds, type Corridor, type LatLng } from '@bheed/core';
import type { Logger } from './log';
import type { Store } from './store/types';

/**
 * Real road speeds, measured now, from TomTom's Traffic API (free plan, no card: 20,000 speed
 * lookups and 200,000 map tiles a month). Two uses:
 *
 *   speeds  the measured speed at one point of each of a city's roads, read here and shared by
 *           everyone for 15 minutes; it replaces the typical-traffic guess for the next two hours
 *   tiles   every road of the city coloured by its current speed, loaded by the map itself
 *
 * Without a key both are off and the app keeps to its typical-traffic model.
 */
export interface RoadReading {
  speedKmh: number;
  freeFlowKmh: number;
  closed: boolean;
}

export interface RoadReadings {
  /** When the speeds were read, ISO time. */
  at: string;
  /** By corridor id. */
  roads: Record<string, RoadReading>;
}

export interface LiveRoads {
  /** Map tile URL templates with {z}/{x}/{y}, or null when there is no key for them. */
  readonly tiles: { light: string; dark: string } | null;
  read(cityId: string, corridors: readonly Corridor[]): Promise<RoadReadings | null>;
}

export const noLiveRoads: LiveRoads = { tiles: null, read: async () => null };

const API = 'https://api.tomtom.com/traffic';
const FRESH_SECONDS = 15 * 60;
/** Speeds older than this say nothing about now. */
const STALE_SECONDS = 40 * 60;
/** 6 roads × 100 reads × 31 days = 18,600 lookups: always inside the free 20,000 a month. */
const ROADS_PER_CITY = 6;
const READS_PER_DAY = 100;
/** TomTom's own 0..1 quality score; below this the speed is mostly a guess. */
const MIN_CONFIDENCE = 0.5;
/** Zoom level of the lookup: at 12 it answers for main roads, not the lane next to the point. */
const LOOKUP_ZOOM = 12;

interface FlowSegment {
  flowSegmentData?: {
    currentSpeed?: number;
    freeFlowSpeed?: number;
    confidence?: number;
    roadClosure?: boolean;
  };
}

/** How full a road is, 0..1, on the scale of the typical-traffic model (time = free × (1 + 1.6c)). */
export function congestionOf(reading: RoadReading): number {
  if (reading.closed || reading.speedKmh <= 0) return 1;
  return Math.min(1, Math.max(0, (reading.freeFlowKmh / reading.speedKmh - 1) / 1.6));
}

/** Measured now, then fading into the forecast over the next two hours. */
export const LIVE_WEIGHTS = [1, 0.75, 0.5, 0.25];

/** A road's forecast corrected by what was just measured; it starts `ahead` slots from now. */
export function blendLive(
  occ: readonly number[],
  reading: RoadReading | undefined,
  ahead = 0,
): number[] {
  if (!reading) return [...occ];
  const live = congestionOf(reading);
  return occ.map((value, i) => {
    const weight = LIVE_WEIGHTS[i + ahead] ?? 0;
    return weight * live + (1 - weight) * value;
  });
}

export function tomTomRoads(
  keys: { speeds?: string; tiles?: string },
  {
    store,
    log,
    now,
    fetchImpl = fetch,
  }: { store: Store; log: Logger; now: () => Date; fetchImpl?: typeof fetch },
): LiveRoads {
  const tile = (style: string) =>
    `${API}/map/4/tile/flow/${style}/{z}/{x}/{y}.png?tileSize=512&key=${encodeURIComponent(keys.tiles ?? '')}`;

  async function lookUp(point: LatLng, key: string): Promise<RoadReading | null> {
    const url = new URL(`${API}/services/4/flowSegmentData/relative0/${LOOKUP_ZOOM}/json`);
    url.search = new URLSearchParams({ key, point: `${point.lat},${point.lng}` }).toString();
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(4000) });
    // No road TomTom measures near this point: nothing is wrong, there is just no reading.
    if (response.status === 400) return null;
    // The status only: the URL holds the key and must not reach the logs.
    if (!response.ok) throw new Error(`TomTom responded ${response.status}`);
    const flow = ((await response.json()) as FlowSegment).flowSegmentData;
    if (!flow?.freeFlowSpeed || flow.currentSpeed === undefined) return null;
    if ((flow.confidence ?? 0) < MIN_CONFIDENCE && !flow.roadClosure) return null;
    // Some busy roads are marked closed while traffic flows on them: believe neither.
    if (flow.roadClosure && flow.currentSpeed > 0) return null;
    return {
      speedKmh: flow.currentSpeed,
      freeFlowKmh: flow.freeFlowSpeed,
      closed: flow.roadClosure ?? false,
    };
  }

  return {
    tiles: keys.tiles ? { light: tile('relative0'), dark: tile('relative0-dark') } : null,

    async read(cityId, corridors) {
      const key = keys.speeds;
      const roads = corridors.filter((c) => c.mode === 'road').slice(0, ROADS_PER_CITY);
      if (!key || roads.length === 0) return null;
      const time = epochSeconds(now());
      try {
        const cached = await store.getCache<RoadReadings>(`roads#${cityId}`);
        if (cached && time - Date.parse(cached.at) / 1000 < FRESH_SECONDS) return cached;

        // One read per city per quarter of an hour, whoever asks first.
        const turn = await store.claim(
          'system',
          `ROADS#${cityId}#${Math.floor(time / FRESH_SECONDS)}`,
          '1',
          time + STALE_SECONDS,
        );
        if (!turn.fresh) return cached;
        const day = now().toISOString().slice(0, 10);
        if ((await store.hit('system', `ROADS#${day}`, time + 48 * 3600)) > READS_PER_DAY) {
          log.warn('live_roads_daily_limit', { cityId });
          return cached;
        }

        const settled = await Promise.allSettled(
          roads.map(async (road) => {
            const middle = road.stops[Math.floor(road.stops.length / 2)] as LatLng;
            return [road.id, await lookUp(middle, key)] as const;
          }),
        );
        const failed = settled.find((r) => r.status === 'rejected');
        if (failed) log.warn('live_roads_failed', { cityId, error: String(failed.reason) });
        const readings: RoadReadings = { at: now().toISOString(), roads: {} };
        for (const result of settled) {
          if (result.status === 'fulfilled' && result.value[1])
            readings.roads[result.value[0]] = result.value[1];
        }
        if (Object.keys(readings.roads).length === 0) return cached;
        await store.putCache(`roads#${cityId}`, readings, time + STALE_SECONDS);
        return readings;
      } catch (error) {
        // Live speeds are an extra: the map must still open without them.
        log.warn('live_roads_failed', { cityId, error: String(error) });
        return null;
      }
    },
  };
}

/** TOMTOM_KEY stays on the server; TOMTOM_TILES_KEY is sent to browsers inside the tile URLs. */
export function liveRoadsFromEnv(
  env: NodeJS.ProcessEnv,
  deps: { store: Store; log: Logger; now: () => Date },
): LiveRoads {
  const speeds = env.TOMTOM_KEY?.trim() || undefined;
  const tiles = env.TOMTOM_TILES_KEY?.trim() || undefined;
  return speeds || tiles ? tomTomRoads({ speeds, tiles }, deps) : noLiveRoads;
}

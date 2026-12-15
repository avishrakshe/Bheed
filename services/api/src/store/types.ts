import type { Counters, SlotKey, TrafficEstimate } from '@bheed/core';

export interface Stats {
  reports: number;
  plans: number;
  journeys: number;
}

export interface WeatherRecord {
  /** Rain in mm/h keyed by IST hour, "YYYY-MM-DDTHH". */
  rainByHour: Record<string, number>;
  /** Public holidays, YYYY-MM-DD. */
  holidays: string[];
  updatedAt: string;
}

/** Where a page view came from: the website, or the Android app. Never mixed. */
export type Platform = 'web' | 'app';

/** Page-view counters for one platform on one IST date. */
export interface ViewDay {
  date: string;
  views: number;
  /** Distinct anonymous devices seen that day. */
  visitors: number;
  /** Views per page name. */
  pages: Record<string, number>;
}

export interface Claim {
  /** True when this call created the marker. */
  fresh: boolean;
  /** The value stored with the marker (the first one, if it already existed). */
  value: string;
}

/**
 * Persistence for the API. One implementation is DynamoDB (single table), the other is in
 * memory for tests and local development. Every `ttl` is Unix epoch seconds; expired records
 * are treated as absent even before DynamoDB's background sweep deletes them.
 */
export interface Store {
  /** Counters for one target for each slot in [from, to] that has any. */
  slotCounters(targetId: string, from: SlotKey, to: SlotKey): Promise<Map<SlotKey, Counters>>;
  /** `slotCounters` for many targets at once (the live map reads a whole city). */
  slotCountersMany(
    targetIds: readonly string[],
    from: SlotKey,
    to: SlotKey,
  ): Promise<Map<string, Map<SlotKey, Counters>>>;
  addCounters(
    targetId: string,
    slot: SlotKey,
    delta: Partial<Counters>,
    ttl: number,
  ): Promise<void>;
  /** Create a once-per-device marker unless a live one exists. */
  claim(deviceId: string, key: string, value: string, ttl: number): Promise<Claim>;
  /** Count a request in a rate-limit window and return the new count. */
  hit(deviceId: string, window: string, ttl: number): Promise<number>;
  getRoute(hash: string, slot: SlotKey): Promise<TrafficEstimate | null>;
  putRoute(hash: string, slot: SlotKey, value: TrafficEstimate, ttl: number): Promise<void>;
  getWeather(cityId: string): Promise<WeatherRecord | null>;
  putWeather(cityId: string, record: WeatherRecord, ttl: number): Promise<void>;
  /** Small JSON blobs fetched from third parties (Instagram reels), shared by every instance. */
  getCache<T>(key: string): Promise<T | null>;
  putCache<T>(key: string, value: T, ttl: number): Promise<void>;
  getStats(): Promise<Stats>;
  addStats(delta: Partial<Stats>): Promise<void>;
  /** Count one view of `page` on `date`, plus `visitors` new distinct visitors (0 or 1). */
  addView(platform: Platform, date: string, page: string, visitors: number): Promise<void>;
  /** View counters for each date in [from, to] that has any, oldest first. */
  viewDays(platform: Platform, from: string, to: string): Promise<ViewDay[]>;
}

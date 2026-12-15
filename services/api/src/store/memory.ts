import {
  EMPTY_COUNTERS,
  epochSeconds,
  type Counters,
  type SlotKey,
  type TrafficEstimate,
} from '@bheed/core';
import type { Claim, Platform, Stats, Store, ViewDay, WeatherRecord } from './types';

interface Entry<T> {
  value: T;
  ttl: number | null;
}

/** In-memory Store with the same semantics as the DynamoDB one, including TTL expiry. */
export class MemoryStore implements Store {
  private readonly items = new Map<string, Entry<unknown>>();
  private stats: Stats = { reports: 0, plans: 0, journeys: 0 };
  private readonly views = new Map<string, ViewDay>();

  constructor(private readonly now: () => Date = () => new Date()) {}

  private live<T>(key: string): T | null {
    const entry = this.items.get(key);
    if (!entry) return null;
    if (entry.ttl !== null && entry.ttl <= epochSeconds(this.now())) {
      this.items.delete(key);
      return null;
    }
    return entry.value as T;
  }

  private set<T>(key: string, value: T, ttl: number | null): void {
    this.items.set(key, { value, ttl });
  }

  async slotCounters(
    targetId: string,
    from: SlotKey,
    to: SlotKey,
  ): Promise<Map<SlotKey, Counters>> {
    const prefix = `P#${targetId}|S#`;
    const result = new Map<SlotKey, Counters>();
    for (const key of [...this.items.keys()].sort()) {
      if (!key.startsWith(prefix)) continue;
      const slot = key.slice(prefix.length);
      if (slot < from || slot > to) continue;
      const counters = this.live<Counters>(key);
      if (counters) result.set(slot, counters);
    }
    return result;
  }

  async slotCountersMany(
    targetIds: readonly string[],
    from: SlotKey,
    to: SlotKey,
  ): Promise<Map<string, Map<SlotKey, Counters>>> {
    const entries = await Promise.all(
      targetIds.map(async (id) => [id, await this.slotCounters(id, from, to)] as const),
    );
    return new Map(entries);
  }

  async addCounters(
    targetId: string,
    slot: SlotKey,
    delta: Partial<Counters>,
    ttl: number,
  ): Promise<void> {
    const key = `P#${targetId}|S#${slot}`;
    const current = this.live<Counters>(key) ?? { ...EMPTY_COUNTERS };
    const next = { ...current };
    for (const field of Object.keys(delta) as (keyof Counters)[]) {
      next[field] += delta[field] ?? 0;
    }
    this.set(key, next, ttl);
  }

  async claim(deviceId: string, key: string, value: string, ttl: number): Promise<Claim> {
    const id = `D#${deviceId}|${key}`;
    const existing = this.live<string>(id);
    if (existing !== null) return { fresh: false, value: existing };
    this.set(id, value, ttl);
    return { fresh: true, value };
  }

  async hit(deviceId: string, window: string, ttl: number): Promise<number> {
    const id = `D#${deviceId}|RL#${window}`;
    const count = (this.live<number>(id) ?? 0) + 1;
    this.set(id, count, ttl);
    return count;
  }

  async getRoute(hash: string, slot: SlotKey): Promise<TrafficEstimate | null> {
    return this.live<TrafficEstimate>(`ROUTE#${hash}|S#${slot}`);
  }

  async putRoute(hash: string, slot: SlotKey, value: TrafficEstimate, ttl: number): Promise<void> {
    this.set(`ROUTE#${hash}|S#${slot}`, value, ttl);
  }

  async getWeather(cityId: string): Promise<WeatherRecord | null> {
    return this.live<WeatherRecord>(`META|WEATHER#${cityId}`);
  }

  async putWeather(cityId: string, record: WeatherRecord, ttl: number): Promise<void> {
    this.set(`META|WEATHER#${cityId}`, record, ttl);
  }

  async getCache<T>(key: string): Promise<T | null> {
    return this.live<T>(`CACHE#${key}`);
  }

  async putCache<T>(key: string, value: T, ttl: number): Promise<void> {
    this.set(`CACHE#${key}`, value, ttl);
  }

  async getStats(): Promise<Stats> {
    return { ...this.stats };
  }

  async addStats(delta: Partial<Stats>): Promise<void> {
    this.stats = {
      reports: this.stats.reports + (delta.reports ?? 0),
      plans: this.stats.plans + (delta.plans ?? 0),
      journeys: this.stats.journeys + (delta.journeys ?? 0),
    };
  }

  async addView(platform: Platform, date: string, page: string, visitors: number): Promise<void> {
    const key = `${platform}|${date}`;
    const day = this.views.get(key) ?? { date, views: 0, visitors: 0, pages: {} };
    day.views += 1;
    day.visitors += visitors;
    day.pages[page] = (day.pages[page] ?? 0) + 1;
    this.views.set(key, day);
  }

  async viewDays(platform: Platform, from: string, to: string): Promise<ViewDay[]> {
    return [...this.views.entries()]
      .filter(([key, day]) => key.startsWith(`${platform}|`) && day.date >= from && day.date <= to)
      .map(([, day]) => ({ ...day, pages: { ...day.pages } }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }
}

import {
  addSlots,
  EMPTY_COUNTERS,
  slotDate,
  SLOTS_PER_DAY,
  slotsBetween,
  type Counters,
  type SlotKey,
  type TrafficEstimate,
} from '@bheed/core';
import { Redis } from '@upstash/redis';
import type { Claim, Platform, Stats, Store, ViewDay, WeatherRecord } from './types';

const COUNTER_FIELDS = Object.keys(EMPTY_COUNTERS) as (keyof Counters)[];
const STAT_FIELDS: (keyof Stats)[] = ['reports', 'plans', 'journeys'];
/** Longest slot range one query may read (a week of half hours). */
const MAX_RANGE_SLOTS = 7 * 48;

/**
 * Upstash Redis (REST) store for serverless hosts such as Vercel. Same semantics as the DynamoDB
 * store; every `ttl` becomes an absolute EXPIREAT so Redis deletes records on time.
 *   bheed:P:<targetId>:<slot>   hash   seat/standing/packed/plans/views/assigned
 *   bheed:SLOT:<slot>           set    target ids that have counters in that slot (read index)
 *   bheed:D:<deviceId>:<key>    string once-per-device marker, or rate-limit counter
 *   bheed:ROUTE:<hash>:<slot>   json   cached road estimate
 *   bheed:WEATHER:<cityId>      json   rain by hour + holidays
 *   bheed:STATS                 hash   global counters
 *   bheed:VIEWS:<web|app>:<date> hash  views, visitors, p:<page> (kept)
 */
export class RedisStore implements Store {
  constructor(
    private readonly redis: Redis,
    private readonly prefix = 'bheed',
  ) {}

  private k(...parts: string[]): string {
    return [this.prefix, ...parts].join(':');
  }

  async slotCounters(
    targetId: string,
    from: SlotKey,
    to: SlotKey,
  ): Promise<Map<SlotKey, Counters>> {
    const all = await this.slotCountersMany([targetId], from, to);
    return all.get(targetId) ?? new Map();
  }

  /**
   * Two pipelined round trips: the per-slot index says which targets have any counters, then
   * only those hashes are read. Most (target, slot) pairs have none, so this saves commands.
   */
  async slotCountersMany(
    targetIds: readonly string[],
    from: SlotKey,
    to: SlotKey,
  ): Promise<Map<string, Map<SlotKey, Counters>>> {
    const result = new Map<string, Map<SlotKey, Counters>>(
      targetIds.map((id) => [id, new Map<SlotKey, Counters>()]),
    );
    const count = slotsBetween(from, to);
    if (count < 0 || targetIds.length === 0) return result;
    const slots = Array.from({ length: Math.min(count, MAX_RANGE_SLOTS) + 1 }, (_, i) =>
      addSlots(from, i),
    );
    const index = this.redis.pipeline();
    for (const slot of slots) index.smembers(this.k('SLOT', slot));
    const members = await index.exec<string[][]>();
    const wanted = new Set(targetIds);
    const pairs: [string, SlotKey][] = [];
    members.forEach((ids, i) => {
      for (const id of ids ?? []) if (wanted.has(id)) pairs.push([id, slots[i] as SlotKey]);
    });
    if (pairs.length === 0) return result;
    const read = this.redis.pipeline();
    for (const [id, slot] of pairs) read.hgetall(this.k('P', id, slot));
    const rows = await read.exec<(Record<string, unknown> | null)[]>();
    rows.forEach((row, i) => {
      if (!row || Object.keys(row).length === 0) return;
      const counters = { ...EMPTY_COUNTERS };
      for (const field of COUNTER_FIELDS) counters[field] = Number(row[field] ?? 0);
      const [id, slot] = pairs[i] as [string, SlotKey];
      result.get(id)?.set(slot, counters);
    });
    return result;
  }

  async addCounters(
    targetId: string,
    slot: SlotKey,
    delta: Partial<Counters>,
    ttl: number,
  ): Promise<void> {
    const fields = COUNTER_FIELDS.filter((f) => (delta[f] ?? 0) !== 0);
    if (fields.length === 0) return;
    const key = this.k('P', targetId, slot);
    const index = this.k('SLOT', slot);
    const pipe = this.redis.pipeline();
    for (const field of fields) pipe.hincrby(key, field, delta[field] ?? 0);
    pipe.expireat(key, ttl);
    pipe.sadd(index, targetId);
    pipe.expireat(index, ttl);
    await pipe.exec();
  }

  async claim(deviceId: string, key: string, value: string, ttl: number): Promise<Claim> {
    const id = this.k('D', deviceId, key);
    const created = await this.redis.set(id, value, { nx: true, exat: ttl });
    if (created === 'OK') return { fresh: true, value };
    const existing = await this.redis.get<string | number>(id);
    return { fresh: false, value: existing === null ? value : String(existing) };
  }

  async hit(deviceId: string, window: string, ttl: number): Promise<number> {
    const id = this.k('D', deviceId, `RL#${window}`);
    const pipe = this.redis.pipeline();
    pipe.incr(id);
    pipe.expireat(id, ttl);
    const [count] = await pipe.exec<[number, number]>();
    return Number(count);
  }

  async getRoute(hash: string, slot: SlotKey): Promise<TrafficEstimate | null> {
    return this.redis.get<TrafficEstimate>(this.k('ROUTE', hash, slot));
  }

  async putRoute(hash: string, slot: SlotKey, value: TrafficEstimate, ttl: number): Promise<void> {
    await this.redis.set(this.k('ROUTE', hash, slot), value, { exat: ttl });
  }

  async getWeather(cityId: string): Promise<WeatherRecord | null> {
    return this.redis.get<WeatherRecord>(this.k('WEATHER', cityId));
  }

  async putWeather(cityId: string, record: WeatherRecord, ttl: number): Promise<void> {
    await this.redis.set(this.k('WEATHER', cityId), record, { exat: ttl });
  }

  async getCache<T>(key: string): Promise<T | null> {
    return this.redis.get<T>(this.k('CACHE', key));
  }

  async putCache<T>(key: string, value: T, ttl: number): Promise<void> {
    await this.redis.set(this.k('CACHE', key), value, { exat: ttl });
  }

  async getStats(): Promise<Stats> {
    const row = await this.redis.hgetall<Record<string, unknown>>(this.k('STATS'));
    return {
      reports: Number(row?.reports ?? 0),
      plans: Number(row?.plans ?? 0),
      journeys: Number(row?.journeys ?? 0),
    };
  }

  async addStats(delta: Partial<Stats>): Promise<void> {
    const fields = STAT_FIELDS.filter((f) => (delta[f] ?? 0) !== 0);
    if (fields.length === 0) return;
    const pipe = this.redis.pipeline();
    for (const field of fields) pipe.hincrby(this.k('STATS'), field, delta[field] ?? 0);
    await pipe.exec();
  }

  async addView(platform: Platform, date: string, page: string, visitors: number): Promise<void> {
    const key = this.k('VIEWS', platform, date);
    const pipe = this.redis.pipeline();
    pipe.hincrby(key, 'views', 1);
    if (visitors) pipe.hincrby(key, 'visitors', visitors);
    pipe.hincrby(key, `p:${page}`, 1);
    await pipe.exec();
  }

  async viewDays(platform: Platform, from: string, to: string): Promise<ViewDay[]> {
    const count = Math.round(slotsBetween(`${from}T00:00`, `${to}T00:00`) / SLOTS_PER_DAY);
    if (count < 0) return [];
    const dates = Array.from({ length: Math.min(count, 366) + 1 }, (_, i) =>
      slotDate(addSlots(`${from}T00:00`, i * SLOTS_PER_DAY)),
    );
    const pipe = this.redis.pipeline();
    for (const date of dates) pipe.hgetall(this.k('VIEWS', platform, date));
    const rows = await pipe.exec<(Record<string, unknown> | null)[]>();
    const days: ViewDay[] = [];
    rows.forEach((row, i) => {
      if (!row || Object.keys(row).length === 0) return;
      const pages: Record<string, number> = {};
      for (const [field, value] of Object.entries(row)) {
        if (field.startsWith('p:')) pages[field.slice(2)] = Number(value);
      }
      days.push({
        date: dates[i] as string,
        views: Number(row.views ?? 0),
        visitors: Number(row.visitors ?? 0),
        pages,
      });
    });
    return days;
  }
}

/** Upstash credentials under either naming the Vercel Marketplace integration uses. */
export function redisFromEnv(env: NodeJS.ProcessEnv = process.env): Redis | null {
  const url = env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN ?? env.KV_REST_API_TOKEN;
  return url && token ? new Redis({ url, token }) : null;
}

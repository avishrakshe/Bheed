import { epochSeconds, slotKeyAt } from '@bheed/core';
import { createApp } from './app';
import { reelsFromEnv } from './instagram';
import { liveRoadsFromEnv } from './liveRoads';
import { jsonLogger } from './log';
import { createService } from './service';
import { MemoryStore } from './store/memory';
import { RedisStore, redisFromEnv } from './store/redis';
import type { Store } from './store/types';
import { typicalTraffic } from './traffic';
import { refreshWeather } from './weather';

/**
 * CORS for the Android app (Capacitor WebView at https://localhost) and other clients. The API is
 * public, anonymous and uses no cookies, so a wildcard is safe. It also has to be the same for
 * every caller: the CDN caches GET responses regardless of the request's Origin.
 */
const CORS_HEADERS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
};
const WEATHER_MAX_AGE_MS = 30 * 60_000;
const WEATHER_CHECK_EVERY_MS = 5 * 60_000;

export interface VercelApiOptions {
  /** Base path the API is mounted under, stripped before routing. */
  basePath?: string;
  /** Run work after the response is sent (Next's `after`, or Vercel's `waitUntil`). */
  background?: (task: Promise<unknown>) => void;
  env?: NodeJS.ProcessEnv;
}

/** The API router on a fetch-style handler, wired for Vercel Functions. */
export function createVercelApi({
  basePath = '/api',
  background = (task) => void task.catch(() => undefined),
  env = process.env,
}: VercelApiOptions = {}) {
  const now = () => new Date();
  const log = jsonLogger({ service: 'bheed-api' });
  const redis = redisFromEnv(env);
  const store: Store = redis ? new RedisStore(redis) : new MemoryStore(now);
  if (!redis)
    log.warn('store_memory', { reason: 'no Upstash Redis credentials; data is not kept' });
  const reels = reelsFromEnv(env, { store, log, now });
  const app = createApp(
    createService({
      store,
      traffic: typicalTraffic,
      now,
      reels,
      liveRoads: liveRoadsFromEnv(env, { store, log, now }),
      analyticsKey: env.ANALYTICS_KEY?.trim() || undefined,
    }),
    log,
  );

  let lastWeatherCheck = 0;
  async function keepWeatherFresh(): Promise<void> {
    const weather = await store.getWeather('vadodara');
    const age = weather ? now().getTime() - Date.parse(weather.updatedAt) : Infinity;
    if (age < WEATHER_MAX_AGE_MS) return;
    // One refresh per half hour across all instances.
    const lock = await store.claim(
      'system',
      `WX#${slotKeyAt(now())}`,
      '1',
      epochSeconds(now()) + 3600,
    );
    if (lock.fresh) await refreshWeather(store, log, now);
  }

  return async function handle(request: Request): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (Date.now() - lastWeatherCheck > WEATHER_CHECK_EVERY_MS) {
      lastWeatherCheck = Date.now();
      background(
        keepWeatherFresh().catch((error: unknown) =>
          log.warn('weather_skipped', { error: String(error) }),
        ),
      );
    }
    const url = new URL(request.url);
    const path = url.pathname.startsWith(basePath)
      ? url.pathname.slice(basePath.length) || '/'
      : url.pathname;
    const response = await app({
      method: request.method,
      path,
      query: Object.fromEntries(url.searchParams),
      body: request.method === 'GET' || request.method === 'HEAD' ? null : await request.text(),
      requestId: request.headers.get('x-vercel-id') ?? undefined,
    });
    return new Response(JSON.stringify(response.body), {
      status: response.status,
      headers: { ...response.headers, ...CORS_HEADERS },
    });
  };
}

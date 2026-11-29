import { epochSeconds, slotKeyAt } from '@bheed/core';
import { createApp } from './app';
import { jsonLogger } from './log';
import { createService } from './service';
import { MemoryStore } from './store/memory';
import { RedisStore, redisFromEnv } from './store/redis';
import type { Store } from './store/types';
import { typicalTraffic } from './traffic';
import { refreshWeather } from './weather';

/** Origins the Android app (Capacitor WebView) and local dev use; the site itself is same-origin. */
const DEFAULT_ORIGINS = [
  'https://localhost',
  'capacitor://localhost',
  'http://localhost',
  'http://localhost:3000',
];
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
  const app = createApp(createService({ store, traffic: typicalTraffic, now }), log);

  const allowed = new Set([
    ...DEFAULT_ORIGINS,
    ...(env.ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
  ]);

  let lastWeatherCheck = 0;
  async function keepWeatherFresh(): Promise<void> {
    const weather = await store.getWeather('mumbai');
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

  function corsHeaders(origin: string | null): Record<string, string> {
    if (!origin || !allowed.has(origin)) return {};
    return {
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'access-control-allow-headers': 'content-type',
      'access-control-max-age': '86400',
      vary: 'origin',
    };
  }

  return async function handle(request: Request): Promise<Response> {
    const origin = request.headers.get('origin');
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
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
      headers: { ...response.headers, ...corsHeaders(origin) },
    });
  };
}

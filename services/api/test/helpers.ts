import { createApp, type ApiResponse } from '../src/app';
import type { LiveRoads } from '../src/liveRoads';
import { silentLogger } from '../src/log';
import { createService } from '../src/service';
import { MemoryStore } from '../src/store/memory';
import { typicalTraffic, type RoadTraffic } from '../src/traffic';

/** Saturday 28 Nov 2026, 12:00 IST. */
export const NOON_SATURDAY = new Date('2026-11-28T06:30:00Z');

export const ANDHERI = { lat: 19.1197, lng: 72.8464 };

export function device(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

export const ANALYTICS_KEY = 'test-analytics-key';

export function testApi(
  options: {
    now?: Date;
    traffic?: RoadTraffic;
    liveRoads?: LiveRoads;
    analyticsKey?: string | null;
  } = {},
) {
  const clock = { now: options.now ?? NOON_SATURDAY };
  const now = () => clock.now;
  const store = new MemoryStore(now);
  const app = createApp(
    createService({
      store,
      traffic: options.traffic ?? typicalTraffic,
      now,
      liveRoads: options.liveRoads,
      analyticsKey:
        options.analyticsKey === null ? undefined : (options.analyticsKey ?? ANALYTICS_KEY),
    }),
    silentLogger,
  );

  const call = async (
    method: string,
    path: string,
    body?: unknown,
  ): Promise<ApiResponse & { json: any }> => {
    const url = new URL(path, 'http://test');
    const response = await app({
      method,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      body: body === undefined ? null : typeof body === 'string' ? body : JSON.stringify(body),
    });
    return { ...response, json: response.body };
  };

  return {
    store,
    clock,
    get: (path: string) => call('GET', path),
    post: (path: string, body: unknown) => call('POST', path, body),
  };
}

export const juhuQuery = (n: number, overrides: Record<string, unknown> = {}) => ({
  deviceId: device(n),
  cityId: 'mumbai',
  origin: ANDHERI,
  destinationId: 'juhu-beach',
  desired: '2026-11-28T18:00',
  flexMins: 60,
  ...overrides,
});

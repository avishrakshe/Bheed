import { corridorsIn } from '@bheed/data';
import { describe, expect, it, vi } from 'vitest';
import {
  blendLive,
  congestionOf,
  liveRoadsFromEnv,
  noLiveRoads,
  tomTomRoads,
} from '../src/liveRoads';
import { silentLogger } from '../src/log';
import { MemoryStore } from '../src/store/memory';
import { NOON_SATURDAY, juhuQuery, testApi } from './helpers';

const flow = (currentSpeed: number, extra: object = {}) =>
  vi.fn(
    async (_url: URL) =>
      new Response(
        JSON.stringify({
          flowSegmentData: { currentSpeed, freeFlowSpeed: 50, confidence: 0.9, ...extra },
        }),
      ),
  );

function setup(fetchImpl: ReturnType<typeof flow>, clock = { now: NOON_SATURDAY }) {
  const now = () => clock.now;
  const store = new MemoryStore(now);
  const roads = tomTomRoads(
    { speeds: 'server-key', tiles: 'tiles-key' },
    { store, log: silentLogger, now, fetchImpl: fetchImpl as unknown as typeof fetch },
  );
  return { roads, clock, store };
}

describe('live road speeds', () => {
  it('turns a speed into congestion on the scale of the traffic model', () => {
    expect(congestionOf({ speedKmh: 50, freeFlowKmh: 50, closed: false })).toBe(0);
    expect(congestionOf({ speedKmh: 25, freeFlowKmh: 50, closed: false })).toBeCloseTo(0.625);
    expect(congestionOf({ speedKmh: 5, freeFlowKmh: 50, closed: false })).toBe(1);
    expect(congestionOf({ speedKmh: 50, freeFlowKmh: 50, closed: true })).toBe(1);
  });

  it('fades from the measurement into the forecast over two hours', () => {
    const free = { speedKmh: 50, freeFlowKmh: 50, closed: false };
    expect(blendLive([0.8, 0.8, 0.8, 0.8, 0.8], free)).toEqual([0, 0.2, 0.4, 0.6, 0.8].map(near));
    expect(blendLive([0.8, 0.8], free, 3)).toEqual([0.6, 0.8].map(near));
    expect(blendLive([0.8], undefined)).toEqual([0.8]);
  });

  it('reads each road once per quarter of an hour, whoever asks', async () => {
    const fetchImpl = flow(20);
    const { roads, clock } = setup(fetchImpl);
    const corridors = corridorsIn('mumbai');
    const first = await roads.read('mumbai', corridors);
    const calls = fetchImpl.mock.calls.length;
    expect(calls).toBeGreaterThan(0);
    expect(calls).toBeLessThanOrEqual(6);
    expect(Object.values(first?.roads ?? {})[0]).toEqual({
      speedKmh: 20,
      freeFlowKmh: 50,
      closed: false,
    });
    expect(await roads.read('mumbai', corridors)).toEqual(first);
    expect(fetchImpl).toHaveBeenCalledTimes(calls);
    clock.now = new Date(NOON_SATURDAY.getTime() + 16 * 60_000);
    await roads.read('mumbai', corridors);
    expect(fetchImpl).toHaveBeenCalledTimes(calls * 2);
  });

  it('stops at the daily limit, which keeps a month inside the free plan', async () => {
    const fetchImpl = flow(20);
    const { roads, store } = setup(fetchImpl);
    const day = NOON_SATURDAY.toISOString().slice(0, 10);
    for (let i = 0; i < 100; i++) await store.hit('system', `ROADS#${day}`, 2_000_000_000);
    expect(await roads.read('mumbai', corridorsIn('mumbai'))).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('ignores unsure readings and never fails the map', async () => {
    const unsure = setup(flow(20, { confidence: 0.2 }));
    expect(await unsure.roads.read('pune', corridorsIn('pune'))).toBeNull();
    const contradictory = setup(flow(30, { roadClosure: true }));
    expect(await contradictory.roads.read('pune', corridorsIn('pune'))).toBeNull();
    const closed = await setup(flow(0, { roadClosure: true })).roads.read(
      'pune',
      corridorsIn('pune'),
    );
    expect(Object.values(closed?.roads ?? {})[0]?.closed).toBe(true);
    const down = vi.fn(async (_url: URL) => new Response('no', { status: 403 }));
    expect(await setup(down).roads.read('pune', corridorsIn('pune'))).toBeNull();
  });

  it('is off without a key', async () => {
    const deps = {
      store: new MemoryStore(() => NOON_SATURDAY),
      log: silentLogger,
      now: () => NOON_SATURDAY,
    };
    expect(liveRoadsFromEnv({} as NodeJS.ProcessEnv, deps)).toBe(noLiveRoads);
    const { json } = await testApi().get('/map?cityId=pune');
    expect(json.traffic).toEqual({ source: 'typical', updatedAt: null, tiles: null });
    expect(json.lines.every((l: { live: unknown }) => l.live === null)).toBe(true);
  });

  it('colours the map and trips by the measured speed, and keeps the server key private', async () => {
    const { roads } = setup(flow(10));
    const { get, post } = testApi({ liveRoads: roads });
    const { json } = await get('/map?cityId=mumbai');
    const measured = json.lines.filter((l: { live: unknown }) => l.live);
    expect(measured.length).toBeGreaterThan(0);
    for (const line of measured) expect(line.occ[0]).toBe(1);
    expect(json.traffic.source).toBe('live');
    expect(json.traffic.tiles.dark).toContain('relative0-dark/{z}/{x}/{y}.png');
    expect(JSON.stringify(json)).not.toContain('server-key');
    const trip = await post('/journey', juhuQuery(1));
    expect(trip.status).toBe(200);
    expect(trip.json).toHaveProperty('roadsMeasuredAt');
  });
});

function near(value: number) {
  return expect.closeTo(value, 5);
}

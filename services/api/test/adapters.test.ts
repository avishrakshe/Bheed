import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { contextLookup } from '../src/context';
import { silentLogger } from '../src/log';
import { DynamoStore } from '../src/store/dynamo';
import { MemoryStore } from '../src/store/memory';
import { amazonLocationTraffic, typicalTraffic } from '../src/traffic';
import { fetchRain, refreshWeather } from '../src/weather';
import { NOON_SATURDAY, juhuQuery, testApi } from './helpers';

const openMeteo = (precipitation: (number | null)[]) =>
  vi.fn(
    async () =>
      new Response(
        JSON.stringify({
          hourly: {
            time: ['2026-11-28T17:00', '2026-11-28T18:00', '2026-11-28T19:00'],
            precipitation,
          },
        }),
      ),
  ) as unknown as typeof fetch;

describe('weather refresh', () => {
  it('keeps only rainy hours, keyed by IST hour', async () => {
    expect(await fetchRain(19, 72, openMeteo([0, 3.2, null]))).toEqual({ '2026-11-28T18': 3.2 });
  });

  it('fails loudly on a bad response', async () => {
    const failing = vi.fn(
      async () => new Response('nope', { status: 503 }),
    ) as unknown as typeof fetch;
    await expect(fetchRain(19, 72, failing)).rejects.toThrow('503');
  });

  it('stores weather and holidays for live and starter cities, skipping failures', async () => {
    const store = new MemoryStore(() => NOON_SATURDAY);
    const flaky = vi.fn(async (url: URL) =>
      url.searchParams.get('latitude')?.startsWith('28')
        ? new Response('down', { status: 500 })
        : new Response(
            JSON.stringify({ hourly: { time: ['2026-11-28T18:00'], precipitation: [5] } }),
          ),
    ) as unknown as typeof fetch;
    const updated = await refreshWeather(store, silentLogger, () => NOON_SATURDAY, flaky);
    // Every live and starter city except Delhi (latitude 28.x), whose request failed.
    for (const id of ['bengaluru', 'mumbai', 'pune', 'vadodara', 'ahmedabad', 'bhuj', 'saputara'])
      expect(updated, id).toContain(id);
    expect(updated).not.toContain('delhi');
    const mumbai = await store.getWeather('mumbai');
    expect(mumbai?.rainByHour['2026-11-28T18']).toBe(5);
    expect(mumbai?.holidays).toContain('2027-01-26');
    expect(await store.getWeather('delhi')).toBeNull();
  });

  it('turns weather into forecast context', () => {
    const context = contextLookup('mumbai', {
      rainByHour: { '2026-11-28T18': 4 },
      holidays: ['2026-11-28'],
      updatedAt: '',
    });
    expect(context('2026-11-28T18:30')).toEqual({ rainMmPerHour: 4, holiday: true });
    expect(contextLookup('mumbai', null)('2027-01-26T10:00')).toEqual({
      rainMmPerHour: 0,
      holiday: true,
    });
  });

  it('makes trains busier and beaches emptier when it rains', async () => {
    const api = testApi();
    await api.store.putWeather(
      'mumbai',
      { rainByHour: { '2026-11-28T18': 6 }, holidays: [], updatedAt: '' },
      2_000_000_000,
    );
    const at = async (id: string) =>
      (await api.get(`/forecast?id=${id}&date=2026-11-28`)).json.slots[36].occ as number;
    const dry = testApi();
    const dryAt = async (id: string) =>
      (await dry.get(`/forecast?id=${id}&date=2026-11-28`)).json.slots[36].occ as number;
    expect(await at('wr-north')).toBeGreaterThan(await dryAt('wr-north'));
    expect(await at('juhu-beach')).toBeLessThan(await dryAt('juhu-beach'));
  });
});

describe('Amazon Location traffic', () => {
  const origin = { lat: 19.12, lng: 72.85 };
  const juhu = { lat: 19.0988, lng: 72.8267 };

  it('asks for routes with and without traffic at the departure time, then caches', async () => {
    const store = new MemoryStore(() => NOON_SATURDAY);
    const send = vi.fn(
      async (command: { input: { Traffic: { Usage: string }; DepartureTime: string } }) => ({
        Routes: [
          { Summary: { Duration: command.input.Traffic.Usage === 'UseTrafficData' ? 1800 : 1200 } },
        ],
      }),
    );
    const traffic = amazonLocationTraffic(store, silentLogger, () => NOON_SATURDAY, {
      send,
    } as never);
    const estimate = await traffic.estimate(origin, 'juhu-beach', juhu, '2026-11-28T18:00');
    expect(estimate).toEqual({ minutes: 30, freeFlowMinutes: 20, source: 'live' });
    expect(send.mock.calls[0]?.[0].input.DepartureTime).toBe('2026-11-28T12:30:00.000Z');
    await traffic.estimate(origin, 'juhu-beach', juhu, '2026-11-28T18:00');
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('falls back to typical traffic on errors or empty answers', async () => {
    const store = new MemoryStore(() => NOON_SATURDAY);
    const broken = amazonLocationTraffic(store, silentLogger, () => NOON_SATURDAY, {
      send: vi.fn(async () => {
        throw new Error('AccessDenied');
      }),
    } as never);
    expect(await broken.estimate(origin, 'juhu-beach', juhu, '2026-11-28T18:00')).toBeNull();
    const empty = amazonLocationTraffic(store, silentLogger, () => NOON_SATURDAY, {
      send: vi.fn(async () => ({ Routes: [] })),
    } as never);
    expect(await empty.estimate(origin, 'juhu-beach', juhu, '2026-11-28T18:00')).toBeNull();
    expect(
      await typicalTraffic.estimate(origin, 'juhu-beach', juhu, '2026-11-28T18:00'),
    ).toBeNull();
  });

  it('labels journeys that used live traffic', async () => {
    const live = {
      source: 'live' as const,
      estimate: async () => ({ minutes: 25, freeFlowMinutes: 15, source: 'live' as const }),
    };
    const res = await testApi({ traffic: live }).post('/journey', juhuQuery(1));
    expect(res.json.traffic).toBe('live');
    const road = res.json.modes.find((m: { mode: string }) => m.mode === 'road');
    expect(road.trafficSource).toBe('live');
  });
});

describe('memory store', () => {
  it('expires records at their ttl', async () => {
    const clock = { now: NOON_SATURDAY };
    const store = new MemoryStore(() => clock.now);
    const ttl = Math.floor(NOON_SATURDAY.getTime() / 1000) + 60;
    expect((await store.claim('d', 'R#x', 'seat', ttl)).fresh).toBe(true);
    expect(await store.claim('d', 'R#x', 'packed', ttl)).toEqual({ fresh: false, value: 'seat' });
    clock.now = new Date(NOON_SATURDAY.getTime() + 61_000);
    expect((await store.claim('d', 'R#x', 'packed', ttl + 600)).fresh).toBe(true);
  });
});

describe('DynamoDB store', () => {
  afterEach(() => vi.restoreAllMocks());

  /** Intercepts document-client commands (before marshalling), so no network is touched. */
  function fakeClient(handler: (name: string, input: Record<string, any>) => unknown) {
    const calls: { name: string; input: Record<string, any> }[] = [];
    vi.spyOn(DynamoDBDocumentClient.prototype, 'send').mockImplementation((async (command: {
      constructor: { name: string };
      input: Record<string, any>;
    }) => {
      calls.push({ name: command.constructor.name, input: command.input });
      return handler(command.constructor.name, command.input);
    }) as never);
    const client = new DynamoDBClient({
      region: 'ap-south-1',
      credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
    });
    return { client, calls };
  }

  it('writes counters with atomic ADD and sets the ttl', async () => {
    const { client, calls } = fakeClient(() => ({}));
    const store = new DynamoStore('BheedTable', client as never, () => NOON_SATURDAY);
    await store.addCounters('juhu-beach', '2026-11-28T18:00', { packed: 1, plans: 0 }, 123);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.input.Item).toEqual({
      PK: 'SLOT#2026-11-28T18:00',
      SK: 'juhu-beach',
      ttl: 123,
    });
    expect(calls[1]?.input).toMatchObject({
      Key: { PK: 'P#juhu-beach', SK: 'S#2026-11-28T18:00' },
      UpdateExpression: 'ADD #packed :packed SET #ttl = :ttl',
    });
    await store.addCounters('juhu-beach', '2026-11-28T18:00', {}, 123);
    expect(calls).toHaveLength(2);
  });

  it('reads counters only for the targets the slot index lists', async () => {
    const { client, calls } = fakeClient((_, input) => {
      const pk = input.ExpressionAttributeValues[':pk'];
      if (pk === 'SLOT#2026-11-28T18:30') return { Items: [{ SK: 'juhu-beach' }, { SK: 'other' }] };
      if (pk === 'P#juhu-beach') return { Items: [{ SK: 'S#2026-11-28T18:30', plans: 2 }] };
      return { Items: [] };
    });
    const store = new DynamoStore('BheedTable', client as never, () => NOON_SATURDAY);
    const many = await store.slotCountersMany(
      ['juhu-beach', 'aksa-beach', 'bandstand'],
      '2026-11-28T18:00',
      '2026-11-28T18:30',
    );
    expect(many.get('juhu-beach')?.get('2026-11-28T18:30')?.plans).toBe(2);
    expect(many.get('aksa-beach')?.size).toBe(0);
    // Two slots looked up in the index, then the one target that has counters.
    expect(calls).toHaveLength(3);
  });

  it('claims markers conditionally and returns the existing value', async () => {
    const { client } = fakeClient((name) => {
      if (name === 'PutCommand') {
        throw new ConditionalCheckFailedException({ message: 'exists', $metadata: {} });
      }
      return {
        Item: { PK: 'D#d', SK: 'A#juhu', value: 'local@2026-11-28T17:30', ttl: 9_999_999_999 },
      };
    });
    const store = new DynamoStore('BheedTable', client as never, () => NOON_SATURDAY);
    expect(await store.claim('d', 'A#juhu', 'road@2026-11-28T18:00', 1)).toEqual({
      fresh: false,
      value: 'local@2026-11-28T17:30',
    });
  });

  it('reads slot counters across pages and ignores expired items', async () => {
    let page = 0;
    const { client } = fakeClient((name) => {
      if (name === 'QueryCommand') {
        page += 1;
        return page === 1
          ? { Items: [{ SK: 'S#2026-11-28T18:00', packed: 2 }], LastEvaluatedKey: { PK: 'x' } }
          : { Items: [{ SK: 'S#2026-11-28T18:30', plans: 3 }] };
      }
      return { Item: { reports: 4, ttl: 1 } };
    });
    const store = new DynamoStore('BheedTable', client as never, () => NOON_SATURDAY);
    const counters = await store.slotCounters('juhu-beach', '2026-11-28T18:00', '2026-11-28T18:30');
    expect(counters.get('2026-11-28T18:00')?.packed).toBe(2);
    expect(counters.get('2026-11-28T18:30')?.plans).toBe(3);
    // The stats item above has an expired ttl, so it reads as empty.
    expect(await store.getStats()).toEqual({ reports: 0, plans: 0, journeys: 0 });
  });

  it('keeps page views per platform, day and page, and reads them back by day', async () => {
    const { client, calls } = fakeClient((name) =>
      name === 'QueryCommand'
        ? {
            Items: [
              { SK: '2026-11-27#T', views: 5, visitors: 3 },
              { SK: '2026-11-27#P#home', views: 4 },
              { SK: '2026-11-27#P#place/juhu-beach', views: 1 },
              { SK: '2026-11-28#T', views: 2, visitors: 1 },
            ],
          }
        : {},
    );
    const store = new DynamoStore('BheedTable', client as never, () => NOON_SATURDAY);
    await store.addView('app', '2026-11-28', 'explore', 1);
    expect(calls.map((c) => c.input.Key)).toEqual([
      { PK: 'VIEWS#app', SK: '2026-11-28#T' },
      { PK: 'VIEWS#app', SK: '2026-11-28#P#explore' },
    ]);
    expect(calls[0]?.input.ExpressionAttributeValues).toEqual({ ':one': 1, ':visitors': 1 });
    expect(await store.viewDays('web', '2026-11-22', '2026-11-28')).toEqual([
      {
        date: '2026-11-27',
        views: 5,
        visitors: 3,
        pages: { home: 4, 'place/juhu-beach': 1 },
      },
      { date: '2026-11-28', views: 2, visitors: 1, pages: {} },
    ]);
    expect(calls[2]?.input.ExpressionAttributeValues).toEqual({
      ':pk': 'VIEWS#web',
      ':from': '2026-11-22#',
      ':to': '2026-11-28#~',
    });
  });
});

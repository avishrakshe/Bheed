import { describe, expect, it } from 'vitest';
import { ANALYTICS_KEY, device, juhuQuery, testApi } from './helpers';

describe('GET /cities and /places', () => {
  it('lists cities with states and modes', async () => {
    const { get } = testApi();
    const res = await get('/cities');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('max-age');
    const mumbai = res.json.cities.find((c: { id: string }) => c.id === 'mumbai');
    expect(mumbai).toMatchObject({ state: 'Maharashtra', status: 'live' });
    expect(mumbai.modes).toEqual(['local', 'metro', 'bus', 'road']);
  });

  it('lists destinations and corridors for a city', async () => {
    const { get } = testApi();
    const res = await get('/places?cityId=mumbai');
    expect(res.status).toBe(200);
    expect(res.json.places.some((p: { id: string }) => p.id === 'juhu-beach')).toBe(true);
    expect(res.json.corridors.some((c: { mode: string }) => c.mode === 'metro')).toBe(true);
  });

  it('validates the city', async () => {
    const { get } = testApi();
    expect((await get('/places')).status).toBe(400);
    expect((await get('/places?cityId=atlantis')).status).toBe(404);
  });
});

describe('GET /forecast', () => {
  it('returns 48 slots with level and confidence', async () => {
    const { get } = testApi();
    const res = await get('/forecast?id=juhu-beach&date=2026-11-28');
    expect(res.status).toBe(200);
    expect(res.json.slots).toHaveLength(48);
    expect(res.json.basis).toBe('seeded_baseline');
    const evening = res.json.slots[36];
    expect(evening).toMatchObject({ slot: '2026-11-28T18:00', confidence: 'low', badge: null });
    expect(evening.occ).toBeGreaterThan(res.json.slots[10].occ);
  });

  it('rejects bad ids and dates', async () => {
    const { get } = testApi();
    expect((await get('/forecast?id=nowhere&date=2026-11-28')).status).toBe(404);
    expect((await get('/forecast?id=juhu-beach&date=2026-13-01')).status).toBe(400);
    const far = await get('/forecast?id=juhu-beach&date=2027-01-15');
    expect(far.status).toBe(400);
    expect(far.json.error.code).toBe('date_out_of_range');
  });
});

describe('POST /journey', () => {
  it('answers "Juhu, 6 PM" with the destination, at least 3 modes and a personal suggestion', async () => {
    const { post } = testApi();
    const res = await post('/journey', juhuQuery(1));
    expect(res.status).toBe(200);
    const { destination, modes, suggestion, traffic, recorded } = res.json;
    expect(destination).toMatchObject({ id: 'juhu-beach', name: 'Juhu Beach' });
    expect(destination.atDesired.level).toBeDefined();
    expect(modes.length).toBeGreaterThanOrEqual(3);
    expect(new Set(modes.map((m: { mode: string }) => m.mode)).size).toBe(modes.length);
    expect(suggestion).toMatchObject({
      mode: expect.any(String),
      depart: expect.stringMatching(/^2026-11-28T1[7-9]/),
    });
    expect(suggestion.totalMins).toBeGreaterThan(0);
    expect(traffic).toBe('typical');
    expect(recorded).toBe(true);
  });

  it('gives different devices different suggestions for the same query', async () => {
    const { post } = testApi();
    const picks = new Set<string>();
    for (let n = 0; n < 20; n++)
      picks.add((await post('/journey', juhuQuery(n))).json.suggestion.id);
    expect(picks.size).toBeGreaterThanOrEqual(2);
  });

  it('keeps one device on the same advice and counts it once', async () => {
    const api = testApi();
    const first = await api.post('/journey', juhuQuery(7));
    for (let n = 100; n < 110; n++) await api.post('/journey', juhuQuery(n));
    const again = await api.post('/journey', juhuQuery(7));
    expect(again.json.suggestion.id).toBe(first.json.suggestion.id);
    expect((await api.get('/stats')).json.journeys).toBe(11);
  });

  it('replaces an earlier pick that is now packed with a fresh one', async () => {
    // Monday evening rush, every mode: some options are packed on board.
    const api = testApi({ now: new Date('2026-11-30T06:30:00Z') });
    const query = (n: number) =>
      juhuQuery(n, {
        desired: '2026-11-30T18:00',
        modes: ['local', 'metro', 'bus', 'road', 'car', 'bike', 'cycle', 'walk'],
      });
    const look = await api.post('/journey', query(1));
    const packed = look.json.modes.find((o: { originLevel: string }) =>
      ['packed', 'avoid'].includes(o.originLevel),
    );
    expect(packed).toBeDefined();
    expect(look.json.suggestion.originLevel).not.toMatch(/packed|avoid/);
    // As if this device had been given that option before the rule existed.
    await api.store.claim(device(2), 'A#juhu-beach#2026-11-30T18:00', packed.id, 2e9);
    const again = await api.post('/journey', query(2));
    expect(again.json.suggestion.id).not.toBe(packed.id);
    expect(again.json.suggestion.originLevel).not.toMatch(/packed|avoid/);
  });

  it('feeds suggestions back into the forecast', async () => {
    const api = testApi();
    const before = (await api.get('/forecast?id=juhu-beach&date=2026-11-28')).json.slots;
    for (let n = 0; n < 30; n++) await api.post('/journey', juhuQuery(n));
    const after = (await api.get('/forecast?id=juhu-beach&date=2026-11-28')).json.slots;
    const total = (slots: { occ: number }[]) => slots.reduce((sum, s) => sum + s.occ, 0);
    expect(total(after)).toBeGreaterThan(total(before));
  });

  it('is read-only beyond the 72 hour window', async () => {
    const api = testApi();
    const res = await api.post('/journey', juhuQuery(1, { desired: '2026-12-03T18:00' }));
    expect(res.status).toBe(200);
    expect(res.json.recorded).toBe(false);
    expect((await api.get('/stats')).json.journeys).toBe(0);
  });

  it('moves a just-passed desired time to now', async () => {
    const api = testApi();
    const res = await api.post('/journey', juhuQuery(1, { desired: '2026-11-28T11:30' }));
    expect(res.status).toBe(200);
    expect(res.json.query.desired).toBe('2026-11-28T12:00');
  });

  it('rejects impossible journeys with clear errors', async () => {
    const { post } = testApi();
    const code = async (body: unknown) => (await post('/journey', body)).json.error?.code;
    expect(await code(juhuQuery(1, { desired: '2026-11-28T09:00' }))).toBe('desired_in_past');
    expect(await code(juhuQuery(1, { desired: '2026-12-20T09:00' }))).toBe('desired_too_far');
    expect(await code(juhuQuery(1, { origin: { lat: 28.6, lng: 77.2 } }))).toBe(
      'origin_out_of_city',
    );
    expect(await code(juhuQuery(1, { cityId: 'kolkata' }))).toBe('not_found');
    expect(await code(juhuQuery(1, { destinationId: 'cubbon-park' }))).toBe('not_found');
    expect(await code(juhuQuery(1, { flexMins: 45 }))).toBe('invalid_input');
    expect(await code(juhuQuery(1, { deviceId: 'not-a-uuid' }))).toBe('invalid_input');
    expect(await code(juhuQuery(1, { desired: '2026-11-28T18:15' }))).toBe('invalid_input');
  });

  it('works in a starter city with road only', async () => {
    const { post } = testApi();
    const res = await post('/journey', {
      ...juhuQuery(1),
      cityId: 'bengaluru',
      origin: { lat: 12.975, lng: 77.606 },
      destinationId: 'cubbon-park',
      desired: '2026-11-28T16:00',
    });
    expect(res.status).toBe(200);
    expect(res.json.modes.map((m: { mode: string }) => m.mode)).toEqual(['road']);
  });

  it('plans only the ways the person wants to travel', async () => {
    const { post } = testApi();
    const res = await post('/journey', juhuQuery(1, { modes: ['bike', 'car', 'cycle'] }));
    expect(res.status).toBe(200);
    expect(res.json.query.modes).toEqual(['bike', 'car', 'cycle']);
    expect(res.json.modes.map((m: { mode: string }) => m.mode).sort()).toEqual([
      'bike',
      'car',
      'cycle',
    ]);
    expect(res.json.distanceKm).toBeGreaterThan(2);
    expect(res.json.weather).toEqual({ rainMmPerHour: 0, holiday: false });
  });

  it('offers nothing for a walk that is too long, and says how far it is', async () => {
    const { post } = testApi();
    const res = await post(
      '/journey',
      juhuQuery(1, { destinationId: 'gateway-of-india', modes: ['walk'] }),
    );
    expect(res.status).toBe(200);
    expect(res.json.modes).toEqual([]);
    expect(res.json.suggestion).toBeNull();
    expect(res.json.distanceKm).toBeGreaterThan(20);
  });

  it('rejects unknown travel modes', async () => {
    const { post } = testApi();
    const res = await post('/journey', juhuQuery(1, { modes: ['teleport'] }));
    expect(res.json.error.code).toBe('invalid_input');
  });
});

describe('GET /map', () => {
  it('returns every place and line in the city with 12 hours of crowd and rain', async () => {
    const { get } = testApi();
    const res = await get('/map?cityId=mumbai');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('public, max-age=60');
    expect(res.json.slots).toHaveLength(24);
    expect(res.json.slots[0]).toBe('2026-11-28T12:00');
    expect(res.json.rain).toHaveLength(24);
    expect(res.json.places.length).toBeGreaterThanOrEqual(40);
    const juhu = res.json.places.find((p: { id: string }) => p.id === 'juhu-beach');
    expect(juhu.occ).toHaveLength(24);
    // Both directions of a line are drawn once.
    const western = res.json.lines.filter((l: { name: string }) => l.name === 'Western line');
    expect(western).toHaveLength(1);
    expect(western[0].stops.length).toBeGreaterThan(5);
  });

  it('shows live reports on the map', async () => {
    const { get, post } = testApi();
    const before = (await get('/map?cityId=mumbai&hours=1')).json;
    await post('/report', { deviceId: device(1), id: 'juhu-beach', level: 'packed' });
    await post('/report', { deviceId: device(2), id: 'wr-north', level: 'packed' });
    const after = (await get('/map?cityId=mumbai&hours=1')).json;
    const juhu = (m: typeof before) => m.places.find((p: { id: string }) => p.id === 'juhu-beach');
    expect(after.slots).toHaveLength(2);
    expect(juhu(after).occ[0]).toBeGreaterThan(juhu(before).occ[0]);
    expect(juhu(after).signals).toBe(1);
    expect(after.lines.find((l: { name: string }) => l.name === 'Western line').signals).toBe(1);
  });

  it('validates the city and the hours', async () => {
    const { get } = testApi();
    expect((await get('/map?cityId=kolkata')).status).toBe(404);
    expect((await get('/map?cityId=mumbai&hours=99')).status).toBe(400);
  });
});

describe('POST /report', () => {
  it('raises the forecast visibly and only once per device per slot', async () => {
    const api = testApi();
    const slotOf = async () =>
      (await api.get('/forecast?id=wr-north&date=2026-11-28')).json.slots.find(
        (s: { slot: string }) => s.slot === '2026-11-28T12:00',
      );
    const before = await slotOf();
    for (let n = 0; n < 4; n++) {
      const res = await api.post('/report', {
        deviceId: device(n),
        id: 'wr-north',
        level: 'packed',
      });
      expect(res.status).toBe(200);
      expect(res.json.slot).toBe('2026-11-28T12:00');
    }
    const after = await slotOf();
    expect(after.occ).toBeGreaterThan(before.occ);
    expect(after.reports).toBe(4);
    expect(after.confidence).toBe('medium');

    const duplicate = await api.post('/report', {
      deviceId: device(0),
      id: 'wr-north',
      level: 'seat',
    });
    expect(duplicate.status).toBe(409);
    expect((await api.get('/stats')).json.reports).toBe(4);
  });

  it('lets the same device report again in the next slot', async () => {
    const api = testApi();
    expect(
      (await api.post('/report', { deviceId: device(1), id: 'juhu-beach', level: 'seat' })).status,
    ).toBe(200);
    api.clock.now = new Date(api.clock.now.getTime() + 30 * 60_000);
    expect(
      (await api.post('/report', { deviceId: device(1), id: 'juhu-beach', level: 'seat' })).status,
    ).toBe(200);
  });

  it('validates the report', async () => {
    const { post } = testApi();
    expect(
      (await post('/report', { deviceId: device(1), id: 'juhu-beach', level: 'crushed' })).status,
    ).toBe(400);
    expect(
      (await post('/report', { deviceId: device(1), id: 'nowhere', level: 'seat' })).status,
    ).toBe(404);
  });
});

describe('POST /plan', () => {
  it('counts "I\'m going" and moves the forecast', async () => {
    const api = testApi();
    const at = async () =>
      (await api.get('/forecast?id=juhu-beach&date=2026-11-28')).json.slots.find(
        (s: { slot: string }) => s.slot === '2026-11-28T19:00',
      );
    const before = await at();
    for (let n = 0; n < 5; n++) {
      expect(
        (
          await api.post('/plan', {
            deviceId: device(n),
            id: 'juhu-beach',
            slot: '2026-11-28T19:00',
          })
        ).status,
      ).toBe(200);
    }
    const after = await at();
    expect(after.plans).toBe(5);
    expect(after.occ).toBeGreaterThan(before.occ);
    expect(
      (await api.post('/plan', { deviceId: device(0), id: 'juhu-beach', slot: '2026-11-28T19:00' }))
        .status,
    ).toBe(409);
  });

  it('only accepts plans in the next 72 hours', async () => {
    const { post } = testApi();
    const res = await post('/plan', {
      deviceId: device(1),
      id: 'juhu-beach',
      slot: '2026-12-02T19:00',
    });
    expect(res.json.error.code).toBe('slot_out_of_range');
    expect(
      (await post('/plan', { deviceId: device(1), id: 'juhu-beach', slot: '2026-11-28T09:00' }))
        .status,
    ).toBe(400);
  });

  it('shows the weekend paradox badge when people check but few commit', async () => {
    const api = testApi();
    // Many people look at Juhu for 6 PM, nobody commits.
    for (let n = 0; n < 12; n++) await api.post('/journey', juhuQuery(n));
    const slots = (await api.get('/forecast?id=juhu-beach&date=2026-11-28')).json.slots;
    expect(slots.some((s: { badge: string | null }) => s.badge === 'quieter')).toBe(true);
  });
});

describe('errors, limits and stats', () => {
  it('rejects unknown routes and bad JSON', async () => {
    const { get, post } = testApi();
    expect((await get('/nope')).status).toBe(404);
    expect((await post('/report', '{oops')).json.error.code).toBe('invalid_json');
    expect((await post('/report', '')).json.error.code).toBe('invalid_json');
  });

  it('rate-limits a device', async () => {
    const { post } = testApi();
    let last = 0;
    for (let n = 0; n < 31; n++) {
      last = (
        await post('/plan', { deviceId: device(1), id: 'juhu-beach', slot: '2026-11-28T19:00' })
      ).status;
    }
    expect(last).toBe(429);
  });

  it('accepts trailing slashes', async () => {
    const { get } = testApi();
    expect((await get('/stats/')).status).toBe(200);
  });
});

describe('POST /view and GET /analytics', () => {
  const view = (n: number, platform: 'web' | 'app', page: string) => ({
    deviceId: device(n),
    platform,
    page,
  });
  const analytics = `/analytics?key=${ANALYTICS_KEY}&days=7`;

  it('keeps website and app views apart, with daily visitors and top pages', async () => {
    const { post, get } = testApi();
    await post('/view', view(1, 'web', 'home'));
    await post('/view', view(1, 'web', 'explore'));
    await post('/view', view(2, 'web', 'home'));
    await post('/view', view(1, 'app', 'explore'));
    const res = await get(analytics);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.json).toMatchObject({ from: '2026-11-22', to: '2026-11-28', days: 7 });
    expect(res.json.web.today).toEqual({ views: 3, visitors: 2 });
    expect(res.json.web.pages).toEqual([
      { page: 'home', views: 2 },
      { page: 'explore', views: 1 },
    ]);
    expect(res.json.app.today).toEqual({ views: 1, visitors: 1 });
    expect(res.json.app.pages).toEqual([{ page: 'explore', views: 1 }]);
    expect(res.json.web.daily).toHaveLength(7);
    expect(res.json.web.daily[0]).toEqual({ date: '2026-11-22', views: 0, visitors: 0 });
  });

  it('counts a device as a new visitor again the next day', async () => {
    const api = testApi();
    await api.post('/view', view(1, 'app', 'explore'));
    api.clock.now = new Date('2026-11-29T06:30:00Z');
    await api.post('/view', view(1, 'app', 'map'));
    await api.post('/view', view(1, 'app', 'map'));
    const { json } = await api.get(analytics);
    expect(json.app.today).toEqual({ views: 2, visitors: 1 });
    expect(json.app.last7).toEqual({ views: 3, visitors: 2 });
    expect(json.app.daily.slice(-2).map((d: { views: number }) => d.views)).toEqual([1, 2]);
  });

  it('needs the right key, and is closed when no key is configured', async () => {
    const { get } = testApi();
    expect((await get('/analytics?key=wrong')).status).toBe(403);
    expect((await get('/analytics')).status).toBe(400);
    const closed = testApi({ analyticsKey: null });
    expect((await closed.get(`/analytics?key=${ANALYTICS_KEY}`)).status).toBe(403);
  });

  it('validates the view and stops counting a flood from one device', async () => {
    const { post, get } = testApi();
    expect((await post('/view', view(1, 'web', 'Bad Page!'))).status).toBe(400);
    expect((await post('/view', { ...view(1, 'web', 'home'), platform: 'ios' })).status).toBe(400);
    let last;
    for (let n = 0; n < 61; n++) last = await post('/view', view(1, 'web', 'home'));
    expect(last?.status).toBe(200);
    expect(last?.json.recorded).toBe(false);
    expect((await get(analytics)).json.web.today.views).toBe(60);
  });
});

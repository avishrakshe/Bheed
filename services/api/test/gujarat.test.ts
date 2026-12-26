import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { instagramReels, noReels, reelsFromEnv } from '../src/instagram';
import { silentLogger } from '../src/log';
import { createService } from '../src/service';
import { MemoryStore } from '../src/store/memory';
import { typicalTraffic } from '../src/traffic';
import { NOON_SATURDAY, testApi } from './helpers';

describe('Gujarat places', () => {
  it('lists Vadodara places with a cover photo and credit', async () => {
    const { get } = testApi();
    const res = await get('/places?cityId=vadodara');
    expect(res.status).toBe(200);
    const withPhoto = res.json.places.filter((p: any) => p.photo);
    expect(withPhoto.length).toBeGreaterThan(10);
    expect(withPhoto[0].photo.small).toMatch(/^https:\/\/(upload|thumb)\.wikimedia\.org\//);
    expect(withPhoto[0].photo.author).toBeTruthy();
  });

  it('serves one place with all its photos and forecast flag', async () => {
    const { get } = testApi();
    const res = await get('/place?id=laxmi-vilas-palace');
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ cityId: 'vadodara', kind: 'palace', forecast: true });
    expect(res.json.photos.length).toBeGreaterThan(0);
    expect(res.json.tags[0]).toBe('laxmivilaspalace');
    expect((await get('/place?id=atlantis')).status).toBe(404);
  });

  it('puts the chosen city first in the hidden spots feed', async () => {
    const { get } = testApi();
    const res = await get('/hidden?cityId=vadodara');
    expect(res.status).toBe(200);
    expect(res.json.spots.length).toBeGreaterThan(10);
    const firstOther = res.json.spots.findIndex((s: any) => s.cityId !== 'vadodara');
    const lastHere = res.json.spots.map((s: any) => s.cityId).lastIndexOf('vadodara');
    if (lastHere >= 0 && firstOther >= 0) expect(lastHere).toBeLessThan(firstOther);
    for (const spot of res.json.spots) expect(spot.photos.length).toBeGreaterThan(0);
    // After the city's own gems, the nearest come first.
    const rest = res.json.spots.slice(firstOther).map((s: any) => s.distanceKm);
    expect(rest).toEqual([...rest].sort((a: number, b: number) => a - b));
    expect((await get('/hidden?cityId=atlantis')).status).toBe(404);
  });

  it('tags places with their own state', async () => {
    const { get } = testApi();
    expect((await get('/place?id=laxmi-vilas-palace')).json.tags).toContain('gujarattourism');
    const mumbai = (await get('/place?id=banganga-tank')).json.tags;
    expect(mumbai).toEqual(['bangangatank', 'maharashtratourism']);
    const first = (await get('/hidden?cityId=mumbai')).json.spots[0];
    expect(first).toMatchObject({ cityId: 'mumbai' });
    expect(first.tags).toContain('hiddengemsofmaharashtra');
  });
});

describe('Instagram reels', () => {
  it('says when reels are not configured, and only allows known hashtags', async () => {
    const { get } = testApi();
    const ok = await get('/reels?tag=hiddengemsofgujarat');
    expect(ok.json).toEqual({ tag: 'hiddengemsofgujarat', configured: false, reels: [] });
    expect((await get('/reels?tag=somethingelse')).status).toBe(400);
    expect(
      reelsFromEnv({}, { store: new MemoryStore(), log: silentLogger, now: () => NOON_SATURDAY }),
    ).toBe(noReels);
  });

  it('searches the hashtag, merges top and recent media, and caches for six hours', async () => {
    const calls: string[] = [];
    const fetchImpl = vi.fn(async (input: URL | string) => {
      const url = new URL(String(input));
      calls.push(url.pathname);
      expect(url.searchParams.get('access_token')).toBe('token');
      if (url.pathname.endsWith('/ig_hashtag_search'))
        return new Response(JSON.stringify({ data: [{ id: 'h1' }] }));
      const top = url.pathname.endsWith('/top_media');
      return new Response(
        JSON.stringify({
          data: top
            ? [
                {
                  id: 'a',
                  media_type: 'IMAGE',
                  media_url: 'https://x/a.jpg',
                  permalink: 'https://ig/a',
                  like_count: 50,
                },
                {
                  id: 'b',
                  media_type: 'VIDEO',
                  media_url: 'https://x/b.mp4',
                  permalink: 'https://ig/b',
                  like_count: 5,
                },
                { id: 'c', media_type: 'CAROUSEL_ALBUM', permalink: 'https://ig/c' },
              ]
            : [
                {
                  id: 'a',
                  media_type: 'IMAGE',
                  media_url: 'https://x/a.jpg',
                  permalink: 'https://ig/a',
                },
              ],
        }),
      );
    }) as unknown as typeof fetch;
    let now = NOON_SATURDAY;
    const store = new MemoryStore(() => now);
    const reels = instagramReels({
      token: 'token',
      userId: '17841',
      store,
      log: silentLogger,
      now: () => now,
      fetchImpl,
    });
    const app = createApp(
      createService({ store, traffic: typicalTraffic, now: () => now, reels }),
      silentLogger,
    );
    const call = () =>
      app({ method: 'GET', path: '/reels', query: { tag: 'kutch' }, body: null }).then(
        (r) => r.body as any,
      );

    const first = await call();
    expect(first.configured).toBe(true);
    // Videos first, then by likes; the album without a media URL is dropped; "a" only once.
    expect(first.reels.map((r: any) => r.id)).toEqual(['b', 'a']);
    expect(calls).toHaveLength(3);

    await call();
    expect(calls).toHaveLength(3);
    now = new Date(NOON_SATURDAY.getTime() + 7 * 3600_000);
    await call();
    expect(calls).toHaveLength(6);
  });

  it('returns no reels rather than failing when Instagram errors', async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: { message: 'Invalid token' } }), { status: 400 }),
    ) as unknown as typeof fetch;
    const reels = instagramReels({
      token: 't',
      userId: 'u',
      store: new MemoryStore(),
      log: silentLogger,
      now: () => NOON_SATURDAY,
      fetchImpl,
    });
    expect(await reels.reels('kutch')).toEqual([]);
  });
});

import { CITIES, getPlace, HIDDEN_HASHTAGS } from '@bheed/data';
import { describe, expect, it } from 'vitest';
import en from '../src/lib/i18n/en.json';
import gu from '../src/lib/i18n/gu.json';
import hi from '../src/lib/i18n/hi.json';
import mr from '../src/lib/i18n/mr.json';
import { arrivalLabel, clockLabel, duration, pct, timeLabel } from '../src/lib/format';
import { handoffsFor, playStoreUrl, uberUrl } from '../src/lib/handoff';
import { CURATED_REELS, mentionsCity, reelsFor, reelsNear } from '../src/lib/reels';
import type { MapResponse } from '../src/lib/api';
import { citiesNear, distanceLabel, hasMovedTo, nearby } from '../src/lib/near';
import type { Lang } from '../src/lib/i18n';
import { NUDGE_LINES } from '../src/lib/nudgeLines';
import { planNudges, type NudgeMode } from '../src/lib/nudges';
import { isNewer } from '../src/lib/release';
import { DEFAULT_CITY, gemTags, isOffered, regionOf } from '../src/lib/region';
import { desiredSlot, nextWeekendDate } from '../src/lib/when';
import simulation from '../src/data/simulation.json';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('dictionaries', () => {
  it('every language has every English key with the same placeholders', () => {
    for (const [lang, dict] of Object.entries({ gu, hi, mr }) as [
      string,
      Record<string, string>,
    ][]) {
      expect(Object.keys(dict).sort(), lang).toEqual(Object.keys(en).sort());
      for (const [key, value] of Object.entries(en)) {
        expect(placeholders(dict[key] ?? ''), `${lang} ${key}`).toEqual(placeholders(value));
      }
    }
  });
});

describe('region', () => {
  it('offers every city of Gujarat and Maharashtra, and no other', () => {
    const offered = CITIES.filter(isOffered);
    expect(offered.map((c) => c.id)).toEqual(
      expect.arrayContaining([DEFAULT_CITY, 'ahmedabad', 'mumbai']),
    );
    expect(new Set(offered.map((c) => c.state))).toEqual(new Set(['Gujarat', 'Maharashtra']));
    for (const c of offered) expect(regionOf(c.id), c.id).toBe(c.state.toLowerCase());
  });

  it('uses hashtags the API accepts', () => {
    for (const city of CITIES.filter(isOffered)) {
      for (const { tag } of gemTags(city.id)) expect(HIDDEN_HASHTAGS).toContain(tag);
    }
    expect(gemTags('mumbai')[0]).toEqual({ tag: 'hiddengemsofmumbai', own: true });
    // Instagram allows 30 different hashtags per account per week.
    expect(HIDDEN_HASHTAGS.length).toBeLessThanOrEqual(30);
    expect(new Set(HIDDEN_HASHTAGS).size).toBe(HIDDEN_HASHTAGS.length);
  });
});

describe('hidden gems', () => {
  it('lists each reel once, credited, in a city the app offers', () => {
    expect(new Set(CURATED_REELS.map((r) => r.code)).size).toBe(CURATED_REELS.length);
    const offered = CITIES.filter(isOffered).map((c) => c.id);
    for (const reel of CURATED_REELS) {
      expect(reel.creator, reel.code).not.toBe('');
      if (reel.cityId) expect(offered).toContain(reel.cityId);
      if (reel.placeId) expect(getPlace(reel.placeId)?.cityId, reel.code).toBe(reel.cityId);
    }
  });

  it('shows only the city itself in Mumbai and Vadodara', () => {
    for (const city of ['mumbai', 'vadodara']) {
      const reels = reelsFor(city);
      expect(reels.length).toBeGreaterThanOrEqual(9);
      expect(reels.every((r) => r.cityId === city)).toBe(true);
    }
  });

  it('fills a city with few reels from its own state, the nearest first', () => {
    const reels = reelsFor('ektanagar');
    expect(reels[0]?.cityId).toBe('ektanagar');
    expect(reels.length).toBeGreaterThan(5);
    expect(reels.some((r) => r.cityId && regionOf(r.cityId) !== 'gujarat')).toBe(false);
    // Wardha has none of its own: Nagpur is next door.
    const wardha = reelsFor('wardha', CURATED_REELS, CITIES);
    expect(wardha[0]?.cityId).toBe('nagpur');
    expect(wardha.every((r) => r.cityId && regionOf(r.cityId) === 'maharashtra')).toBe(true);
  });

  it('puts the reels nearest to the person first, with honest distances', () => {
    const places = ['lothal', 'golden-bridge-bharuch'].map((id) => {
      const place = getPlace(id);
      if (!place) throw new Error(`${id} is gone`);
      return place;
    });
    const near = reelsNear({ lat: 22.52, lng: 72.25 }, CURATED_REELS, CITIES, places);
    expect(near).toHaveLength(CURATED_REELS.length);
    expect(near[0]?.reel.placeId).toBe('lothal');
    expect(near[0]?.km).toBeLessThan(5);
    // A reel of the city someone stands in has no exact spot, so it claims no distance.
    const bharuch = CITIES.find((c) => c.id === 'bharuch');
    if (!bharuch) throw new Error('no Bharuch');
    const own = reelsNear(bharuch, CURATED_REELS, CITIES, []).find(
      ({ reel }) => reel.cityId === 'bharuch',
    );
    expect(own?.km).toBeNull();
  });

  it('knows the older names of a city in a caption', () => {
    const vadodara = { id: 'vadodara', name: 'Vadodara' };
    expect(mentionsCity('Hidden spot in Baroda #hiddengem', vadodara)).toBe(true);
    expect(mentionsCity('Hidden cafe in Kochi #hiddengem', vadodara)).toBe(false);
    const nashik = { id: 'nashik', name: 'Nashik & Trimbak' };
    expect(mentionsCity('Hidden waterfall near Nashik', nashik)).toBe(true);
  });
});

describe('near you', () => {
  const offered = CITIES.filter(isOffered);
  const place = (id: string, lng: number, occ: number, extra: object = {}) => ({
    id,
    name: id,
    kind: 'park',
    lat: 18.52,
    lng,
    open: null,
    occ: [occ],
    signals: 0,
    hidden: false,
    photo: null,
    ...extra,
  });
  const map = (places: object[], lines: object[] = []) =>
    ({ cityId: 'pune', slots: ['2026-12-26T18:00'], places, lines }) as unknown as MapResponse;
  const here = { lat: 18.52, lng: 73.85 };

  it('finds the nearest city, and its neighbour near a border', () => {
    expect(citiesNear(offered, here)[0]?.id).toBe('pune');
    expect(citiesNear(offered, { lat: 19.076, lng: 72.8777 })[0]?.id).toBe('mumbai');
    expect(citiesNear(offered, { lat: 22.3, lng: 73.2 })[0]?.id).toBe('vadodara');
    expect(citiesNear(offered, { lat: 18.65, lng: 73.6 }).map((c) => c.id)).toEqual(
      expect.arrayContaining(['pune', 'lonavala']),
    );
    expect(citiesNear(offered, { lat: 28.6, lng: 77.2 })).toEqual([]);
  });

  it('changes city only after clearly leaving it', () => {
    const [a, b] = [
      { lat: 18, lng: 73 },
      { lat: 18, lng: 73.4 },
    ];
    expect(hasMovedTo(b, a, { lat: 18, lng: 73.21 })).toBe(false);
    expect(hasMovedTo(b, a, { lat: 18, lng: 73.3 })).toBe(true);
    expect(hasMovedTo(b, undefined, a)).toBe(true);
  });

  it('sorts what is around into quiet, busy and lesser-known', () => {
    const result = nearby(
      [
        map(
          [
            place('far-quiet', 73.89, 0.2),
            place('near-quiet', 73.851, 0.2),
            place('packed', 73.86, 0.9),
            place('closed', 73.855, 0.1, { open: { from: 10, to: 20 } }),
            place('gem', 73.87, 0.5, { hidden: true }),
            place('platform', 73.852, 0.1, { kind: 'station' }),
          ],
          [
            { id: 'r', name: 'Road', mode: 'road', occ: [0.8], live: null, stops: [here] },
            { id: 't', name: 'Train', mode: 'local', occ: [0.9], live: null, stops: [here] },
          ],
        ),
      ],
      here,
    );
    expect(result.quiet.map((p) => p.id)).toEqual(['near-quiet', 'far-quiet']);
    expect(result.busy.map((p) => p.id)).toEqual(['packed']);
    expect(result.roads.map((r) => r.id)).toEqual(['r']);
    expect(result.lesser.map((p) => p.id)).toEqual(['gem']);
  });

  it('writes distances the way people say them', () => {
    expect([0.02, 0.83, 3.44, 27.4].map(distanceLabel)).toEqual([
      '100 m',
      '800 m',
      '3.4 km',
      '27 km',
    ]);
  });
});

describe('funny nudges', () => {
  const now = new Date(2026, 11, 28, 14, 10);
  const places = [
    { id: 'lothal', name: 'Lothal' },
    { id: 'malav-talav-dholka', name: 'Malav Talav' },
  ];
  const plan = (mode: NudgeMode, lang: Lang = 'en', gems = places) =>
    planNudges({ now, mode, lang, city: 'Dholka', places: gems });

  it('sends one every half hour, by day only', () => {
    const nudges = plan('half');
    expect(nudges[0]?.at).toEqual(new Date(2026, 11, 28, 14, 30));
    expect(nudges[1]?.at).toEqual(new Date(2026, 11, 28, 15));
    expect(nudges.at(-1)?.at).toEqual(new Date(2027, 0, 3, 21));
    expect(nudges).toHaveLength(14 + 6 * 25);
    expect(new Set(nudges.map((n) => n.id)).size).toBe(nudges.length);
  });

  it('sends less often when asked, starting after the app was left', () => {
    const nudges = plan('hourly');
    expect(nudges[0]?.at).toEqual(new Date(2026, 11, 28, 15));
    expect(nudges).toHaveLength(7 + 6 * 13);
    expect(nudges.every((n) => n.at.getHours() >= 9 && n.at.getHours() <= 21)).toBe(true);
    expect(new Set(nudges.map((n) => n.id)).size).toBe(nudges.length);
    expect(plan('few')).toHaveLength(1 + 6 * 3);
    expect(plan('off')).toEqual([]);
  });

  it('does not repeat itself within a week, in the chosen language', () => {
    const gems = Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, km: i + 3 }));
    const script = {
      en: /[a-z]/,
      gu: /[\u0A80-\u0AFF]/,
      hi: /[\u0900-\u097F]/,
      mr: /[\u0900-\u097F]/,
    };
    for (const lang of ['en', 'gu', 'hi', 'mr'] as const) {
      const all = Object.values(NUDGE_LINES[lang]).flat();
      expect(new Set(all.map(([title]) => title)).size).toBe(all.length);
      const nudges = plan('half', lang, gems);
      const texts = nudges.map((n) => n.title + n.body);
      const twice = texts.filter((text, i) => texts.indexOf(text) !== i);
      expect(twice).toEqual([]);
      for (const text of texts) expect(text).toMatch(script[lang]);
      const kms = nudges
        .filter((n) => n.placeId !== null)
        .map((n) => n.title + n.body)
        .flatMap((text) => /(\d+) (?:km|કિમી|किमी)/.exec(text)?.[1] ?? [])
        .map(Number);
      expect(kms.length).toBeGreaterThan(15);
      expect(Math.max(...kms)).toBeLessThanOrEqual(20);
    }
    const hindi = new Set(
      Object.values(NUDGE_LINES.hi)
        .flat()
        .map(([, body]) => body),
    );
    const marathi = Object.values(NUDGE_LINES.mr).flat();
    expect(marathi.filter(([, body]) => hindi.has(body))).toEqual([]);
  });

  it('talks about the weekend from Thursday to Saturday only', () => {
    const weekend = new Set(NUDGE_LINES.en.weekend.map(([title]) => title));
    const days = plan('half')
      .filter((n) => weekend.has(n.title))
      .map((n) => n.at.getDay());
    expect(new Set(days)).toEqual(new Set([4, 5, 6]));
    expect(days).toHaveLength(9);
  });

  it('fills in every line and never tells the same joke twice in a day', () => {
    for (const lang of ['en', 'gu', 'hi', 'mr'] as const) {
      for (const gems of [places, []]) {
        const nudges = plan('half', lang, gems);
        const byDay = new Map<string, string[]>();
        for (const n of nudges) {
          expect(`${n.title}${n.body}`).not.toMatch(/[{}]|undefined/);
          expect(n.title && n.body).toBeTruthy();
          const day = n.at.toDateString();
          byDay.set(day, [...(byDay.get(day) ?? []), n.title]);
        }
        for (const titles of byDay.values()) expect(new Set(titles).size).toBe(titles.length);
        expect(nudges.some((n) => n.placeId !== null)).toBe(gems.length > 0);
      }
    }
  });
});

describe('app updates', () => {
  it('knows which version is newer', () => {
    expect(isNewer('1.5.2', '1.5.1')).toBe(true);
    expect(isNewer('1.10.0', '1.9.9')).toBe(true);
    expect(isNewer('2.0', '1.9.9')).toBe(true);
    expect(isNewer('1.5.1', '1.5.1')).toBe(false);
    expect(isNewer('1.5.0', '1.5.1')).toBe(false);
    expect(isNewer('nightly', '1.5.1')).toBe(false);
  });
});

describe('formatting', () => {
  it('formats IST clock times', () => {
    expect(timeLabel('2026-11-28T18:00')).toBe('6:00 PM');
    expect(timeLabel('2026-11-28T00:30')).toBe('12:30 AM');
    expect(timeLabel('2026-11-28T12:00')).toBe('12:00 PM');
    expect(clockLabel(24 * 60 + 15)).toBe('12:15 AM');
  });

  it('shows the real arrival time, not the arrival slot', () => {
    expect(arrivalLabel('2026-11-28T21:00', 25)).toBe('9:25 PM');
    expect(arrivalLabel('2026-11-28T23:30', 47)).toBe('12:15 AM');
  });

  it('formats durations and percentages', () => {
    expect(duration(42)).toBe('42 min');
    expect(duration(60)).toBe('1 h');
    expect(duration(79)).toBe('1 h 19 min');
    expect(pct(0.534)).toBe('53%');
  });
});

describe('when', () => {
  // Wednesday 25 Nov 2026, 10:10 IST
  const wednesday = new Date('2026-11-25T04:40:00Z');

  it('builds the desired slot for each option', () => {
    expect(desiredSlot('now', '18:00', wednesday)).toBe('2026-11-25T10:00');
    expect(desiredSlot('today', '18:00', wednesday)).toBe('2026-11-25T18:00');
    expect(desiredSlot('tomorrow', '18:00', wednesday)).toBe('2026-11-26T18:00');
    expect(desiredSlot('weekend', '18:00', wednesday)).toBe('2026-11-28T18:00');
  });

  it('treats a weekend day as this weekend', () => {
    expect(nextWeekendDate(new Date('2026-11-29T04:40:00Z'))).toBe('2026-11-29');
  });
});

describe('hand-offs to Uber, Rapido, Chalo and Where Is My Train', () => {
  const trip = {
    cityId: 'mumbai',
    origin: { name: 'Andheri', lat: 19.1192, lng: 72.8469 },
    destination: { name: 'IIT Bombay', lat: 19.13361, lng: 72.91537 },
  };
  const query = (url: string) => new URL(url).searchParams;

  it('sends local trains to Where Is My Train and Mumbai buses to Chalo', () => {
    expect(handoffsFor('local', trip)).toEqual([
      {
        app: 'wimt',
        androidPackage: 'com.whereismytrain.android',
        url: 'https://play.google.com/store/apps/details?id=com.whereismytrain.android',
      },
    ]);
    expect(handoffsFor('bus', trip).map((h) => h.androidPackage)).toEqual(['app.zophop']);
    // Chalo does not run Vadodara's city buses; metro, walking, cycling and your own car have no hand-off.
    expect(handoffsFor('bus', { ...trip, cityId: 'vadodara' })).toEqual([]);
    for (const mode of ['metro', 'walk', 'cycle', 'car'] as const) {
      expect(handoffsFor(mode, trip), mode).toEqual([]);
    }
  });

  it('offers Rapido beside Uber for a cab or auto, and as a bike taxi in any city', () => {
    expect(handoffsFor('road', trip).map((h) => h.app)).toEqual(['uber', 'rapido']);
    for (const cityId of ['mumbai', 'vadodara']) {
      expect(handoffsFor('bike', { ...trip, cityId })).toEqual([
        {
          app: 'rapido',
          androidPackage: 'com.rapido.passenger',
          url: 'https://play.google.com/store/apps/details?id=com.rapido.passenger',
        },
      ]);
    }
  });

  it('opens Uber with the pickup and drop filled in', () => {
    const [uber] = handoffsFor('road', trip);
    expect(uber?.androidPackage).toBe('com.ubercab');
    const url = new URL(uber?.url ?? '');
    expect(`${url.origin}${url.pathname}`).toBe('https://m.uber.com/looking');
    expect(JSON.parse(query(url.href).get('pickup') ?? '')).toEqual({
      latitude: 19.1192,
      longitude: 72.8469,
      addressLine1: 'Andheri',
    });
    expect(JSON.parse(query(url.href).get('drop[0]') ?? '')).toEqual({
      latitude: 19.13361,
      longitude: 72.91537,
      addressLine1: 'IIT Bombay',
    });
  });

  it('lets Uber pick you up where you are when the trip starts from your location', () => {
    const url = uberUrl(null, trip.destination);
    expect(query(url).get('pickup')).toBe('my_location');
    expect(playStoreUrl('app.zophop')).toBe(
      'https://play.google.com/store/apps/details?id=app.zophop',
    );
  });
});

describe('simulation data used by the site', () => {
  it('shows the herd peak well above the anti-herd peak', () => {
    expect(simulation.bheed.assignments).toHaveLength(simulation.scenario.users);
    expect(simulation.normal.peak).toBeGreaterThan(simulation.bheed.peak + 0.1);
    expect(new Set(simulation.bheed.assignments).size).toBe(5);
  });
});

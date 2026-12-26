import { describe, expect, it } from 'vitest';
import {
  forecastOccupancy,
  CALM_CONTEXT,
  EMPTY_COUNTERS,
  haversineKm,
  inWindow,
  planRoutes,
  slotIndex,
} from '@bheed/core';
import {
  CITIES,
  CORRIDORS,
  PLACES,
  closedOutside,
  corridorsIn,
  gaussianCurve,
  getCity,
  getCorridor,
  getPlace,
  getMedia,
  getTarget,
  GUJARAT,
  HIDDEN_SPOTS,
  holidaysFor,
  MAHARASHTRA,
  MUMBAI,
  placesIn,
  PROFILES,
} from '../src';

const peakHour = (curve: readonly number[]): number => curve.indexOf(Math.max(...curve)) / 2;

describe('names', () => {
  it('have no garbled characters (UTF-8 saved as Windows-1252, e.g. "â†’" for "→")', () => {
    const names = [
      ...CITIES.map((c) => c.name),
      ...PLACES.map((p) => p.name),
      ...CORRIDORS.map((c) => c.name),
      ...CORRIDORS.flatMap((c) => c.stops.map((s) => s.name)),
    ];
    expect(names.filter((n) => /[ÂÃâ][\u0080-⃿]/.test(n))).toEqual([]);
  });
});

describe('baseline curves', () => {
  it('has 48 values in 0..1 for every profile', () => {
    for (const curves of Object.values(PROFILES)) {
      for (const curve of [curves.weekday, curves.weekend]) {
        expect(curve).toHaveLength(48);
        expect(curve.every((v) => v >= 0 && v <= 1)).toBe(true);
      }
    }
  });

  it('peaks where Mumbai is known to peak', () => {
    // Peak slot start times: the 9:00 slot (centred 9:15) and the 18:00/18:30 pair around 6:30 PM.
    expect(peakHour(PROFILES.transitInbound.weekday)).toBe(9);
    expect([18, 18.5]).toContain(peakHour(PROFILES.transitOutbound.weekday));
    expect([18, 18.5]).toContain(peakHour(PROFILES.seaFace.weekend));
    // Sundays are flatter for trains
    expect(Math.max(...PROFILES.transitOutbound.weekend)).toBeLessThan(
      Math.max(...PROFILES.transitOutbound.weekday),
    );
  });

  it('keeps malls closed before 10:30 AM', () => {
    expect(PROFILES.mall.weekday.slice(0, 21).every((v) => v === 0)).toBe(true);
    expect(PROFILES.mall.weekend[21]).toBeGreaterThan(0);
  });

  it('builds curves from peaks and opening hours', () => {
    const curve = gaussianCurve([{ at: 12, width: 1, height: 2 }], 0);
    expect(curve[24]).toBe(1);
    expect(closedOutside(curve, { from: 20, to: 30 })[19]).toBe(0);
  });
});

describe('catalogue', () => {
  it('ships Vadodara, Ahmedabad and Mumbai live, and starter cities across Gujarat', () => {
    expect(getCity('mumbai')?.status).toBe('live');
    expect(getCity('vadodara')?.status).toBe('live');
    expect(getCity('ahmedabad')?.status).toBe('live');
    const starters = CITIES.filter((c) => c.status === 'starter').map((c) => c.id);
    for (const id of ['surat', 'rajkot', 'bhuj', 'somnath', 'dwarka', 'patan', 'saputara']) {
      expect(starters, id).toContain(id);
    }
    expect(starters).toContain('pune');
    expect(CITIES.filter((c) => c.state === 'Gujarat').length).toBeGreaterThanOrEqual(13);
  });

  it('places every destination and stop close enough to its city to plan from', () => {
    for (const place of PLACES) {
      // The hill towns of Maharashtra gather forts from further out.
      expect(haversineKm(place, getCity(place.cityId)!), place.id).toBeLessThan(75);
    }
    for (const corridor of CORRIDORS) {
      for (const stop of corridor.stops) {
        expect(haversineKm(stop, getCity(corridor.cityId)!), stop.name).toBeLessThan(60);
      }
    }
  });

  it('has a good spread of places in Mumbai, including the new kinds', () => {
    const mumbai = placesIn('mumbai');
    expect(mumbai.length).toBeGreaterThanOrEqual(40);
    expect(getPlace('gateway-of-india')?.kind).toBe('monument');
    expect(getPlace('csmvs-museum')?.open).toBeDefined();
    expect(getCorridor('metro3-south')?.stops.length).toBeGreaterThan(20);
  });

  it('has unique ids across places and corridors', () => {
    const ids = [...PLACES, ...CORRIDORS].map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('only references cities that exist and modes the city offers', () => {
    for (const target of [...PLACES, ...CORRIDORS]) {
      expect(getCity(target.cityId), target.id).toBeDefined();
    }
    for (const corridor of CORRIDORS) {
      expect(getCity(corridor.cityId)?.modes).toContain(corridor.mode);
      expect(corridor.stops.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('gives every live and starter city places and roads', () => {
    for (const city of CITIES.filter((c) => c.status !== 'coming_soon')) {
      expect(placesIn(city.id).length).toBeGreaterThan(0);
      expect(corridorsIn(city.id).some((c) => c.mode === 'road')).toBe(true);
    }
  });

  it('has Gujarat heritage with photos and credits, and hidden gems', () => {
    const vadodara = placesIn('vadodara');
    expect(vadodara.length).toBeGreaterThanOrEqual(25);
    expect(placesIn('ahmedabad').length).toBeGreaterThanOrEqual(25);
    const withPhotos = GUJARAT.filter((p) => p.photos.length > 0);
    expect(withPhotos.length / GUJARAT.length).toBeGreaterThan(0.75);
    for (const place of withPhotos) {
      for (const photo of place.photos) {
        expect(photo.author, photo.title).not.toBe('');
        expect(photo.license, photo.title).not.toBe('');
        expect(photo.full).toMatch(/^https:\/\/(upload|thumb)\.wikimedia\.org\//);
        expect(photo.w).toBeGreaterThanOrEqual(900);
      }
    }
    expect(HIDDEN_SPOTS.length).toBeGreaterThanOrEqual(15);
    // Every Gujarat place with a city is plannable, with the photo record behind it.
    for (const place of GUJARAT.filter((p) => p.cityId)) {
      expect(getPlace(place.id)?.cityId, place.id).toBe(place.cityId);
      expect(getMedia(place.id)).toBe(place);
    }
  });

  it('has a deep list of hidden gems for Vadodara and Mumbai', () => {
    const gems = (cityId: string) =>
      [...GUJARAT, ...MUMBAI].filter((p) => p.hidden && p.cityId === cityId);
    expect(gems('vadodara').length).toBeGreaterThanOrEqual(35);
    expect(gems('mumbai').length).toBeGreaterThanOrEqual(60);
    for (const id of ['khotachiwadi', 'ambernath-shiv-temple', 'sahar-ki-masjid-champaner']) {
      expect(getMedia(id)?.hidden, id).toBe(true);
    }
    // Page-view names are "place/<id>" and at most 64 characters.
    for (const p of [...GUJARAT, ...MUMBAI]) expect(`place/${p.id}`.length).toBeLessThanOrEqual(64);
    // The importer once lost nearly every Gujarat introduction.
    const withArticle = GUJARAT.filter((p) => p.wikipedia);
    const withSummary = withArticle.filter((p) => p.summary);
    expect(withSummary.length / withArticle.length).toBeGreaterThan(0.9);
  });

  it('covers all of Maharashtra with places, photos and hidden gems', () => {
    const cities = CITIES.filter((c) => c.state === 'Maharashtra');
    expect(cities).toHaveLength(40);
    for (const city of cities) {
      expect(city.status, city.id).not.toBe('coming_soon');
      expect(placesIn(city.id).length, city.id).toBeGreaterThanOrEqual(5);
      expect(
        placesIn(city.id).some((p) => getMedia(p.id)?.hidden),
        city.id,
      ).toBe(true);
    }
    expect(MAHARASHTRA.length).toBeGreaterThan(500);
    const share = (test: (p: (typeof MAHARASHTRA)[number]) => boolean) =>
      MAHARASHTRA.filter(test).length / MAHARASHTRA.length;
    expect(share((p) => p.photos.length > 0)).toBeGreaterThan(0.6);
    expect(share((p) => p.summary !== null)).toBeGreaterThan(0.9);
    for (const p of MAHARASHTRA) {
      expect(`place/${p.id}`.length, p.id).toBeLessThanOrEqual(64);
      expect(getPlace(p.id)?.cityId, p.id).toBe(p.cityId);
      for (const photo of p.photos) expect(photo.license, photo.title).not.toBe('');
    }
    // Every point is in or right beside the state.
    for (const p of MAHARASHTRA) {
      expect(p.lat > 15.6 && p.lat < 22.1 && p.lng > 72.6 && p.lng < 80.9, p.id).toBe(true);
    }
  });

  it('covers all of Gujarat with places, photos and hidden gems', () => {
    const cities = CITIES.filter((c) => c.state === 'Gujarat');
    expect(cities).toHaveLength(39);
    for (const city of cities) {
      expect(city.status, city.id).not.toBe('coming_soon');
      const places = placesIn(city.id);
      expect(places.length, city.id).toBeGreaterThanOrEqual(3);
      expect(
        places.some((p) => getMedia(p.id)?.hidden),
        city.id,
      ).toBe(true);
      expect(
        places.some((p) => getMedia(p.id)?.photos.length),
        city.id,
      ).toBe(true);
    }
    expect(GUJARAT.length).toBeGreaterThan(500);
    // Every place belongs to an area, so every one has a forecast.
    expect(GUJARAT.filter((p) => !p.cityId).map((p) => p.id)).toEqual([]);
    for (const p of GUJARAT) {
      expect(p.lat > 20.1 && p.lat < 24.75 && p.lng > 68.1 && p.lng < 74.5, p.id).toBe(true);
    }
  });

  it('expects a hidden gem to be quieter than a famous place of the same kind', () => {
    const peak = (id: string) => Math.max(...(getPlace(id)?.curves.weekend ?? []));
    expect(peak('kevada-masjid-champaner')).toBeLessThan(peak('jama-masjid-champaner') * 0.85);
    expect(peak('hazira-maqbara')).toBeGreaterThan(0.1);
  });

  it('runs the Ahmedabad Metro and Vadodara city buses', () => {
    expect(new Set(corridorsIn('ahmedabad').map((c) => c.mode))).toEqual(
      new Set(['metro', 'road']),
    );
    expect(new Set(corridorsIn('vadodara').map((c) => c.mode))).toEqual(new Set(['bus', 'road']));
    expect(getCorridor('amd-blue-west')?.stops.length).toBeGreaterThan(10);
  });

  it('covers all four modes in Mumbai', () => {
    expect(new Set(corridorsIn('mumbai').map((c) => c.mode))).toEqual(
      new Set(['local', 'metro', 'bus', 'road']),
    );
  });

  it('covers the Mumbai region: Thane, Navi Mumbai, Vasai–Virar, Kalyan and Powai', () => {
    const stops = (id: string) => getCorridor(id)?.stops.map((s) => s.name) ?? [];
    expect(stops('wr-south')[0]).toBe('Virar');
    expect(stops('cr-south')).toEqual(expect.arrayContaining(['Kalyan', 'Thane', 'Kanjurmarg']));
    expect(stops('thr-panvel')).toEqual(expect.arrayContaining(['Thane', 'Airoli', 'Nerul']));
    expect(stops('metro7-south')).toContain('Gundavali');
    expect(getPlace('iit-bombay')).toMatchObject({ cityId: 'mumbai', kind: 'campus' });
    for (const id of ['upvan-lake', 'dy-patil-stadium', 'vasai-fort', 'kanheri-caves']) {
      expect(getPlace(id)?.cityId, id).toBe('mumbai');
    }
    // Hand-picked places keep their own point; Wikipedia only adds photos and an introduction.
    expect(getPlace('juhu-beach')).toMatchObject({ lat: 19.0988, lng: 72.8267 });
    expect(getMedia('juhu-beach')?.photos.length).toBeGreaterThan(0);
    const mumbaiMedia = MUMBAI.filter((p) => p.photos.length > 0);
    expect(mumbaiMedia.length / MUMBAI.length).toBeGreaterThan(0.75);
    expect(HIDDEN_SPOTS.some((s) => s.cityId === 'mumbai')).toBe(true);
  });

  it('plans IIT Bombay by bus and Navi Mumbai by the Trans-Harbour line', () => {
    const corridors = corridorsIn('mumbai');
    const iit = getPlace('iit-bombay')!;
    const andheri = { lat: 19.1192, lng: 72.8469 };
    const toIit = planRoutes(andheri, iit, corridors, ['bus', 'road']);
    expect(toIit.routes.find((r) => r.mode === 'bus')?.corridor.id).toBe('best-andheri-powai');
    const thane = { lat: 19.1858, lng: 72.9754 };
    const toNerul = planRoutes(thane, getPlace('dy-patil-stadium')!, corridors, ['local']);
    expect(toNerul.routes[0]).toMatchObject({ boardStop: 'Thane', alightStop: 'Nerul' });
  });

  it('looks targets up by id', () => {
    expect(getPlace('juhu-beach')?.kind).toBe('beach');
    expect(getCorridor('wr-north')?.mode).toBe('local');
    expect(getTarget('wr-north')?.name).toContain('Western line');
    expect(getTarget('juhu-beach')?.name).toBe('Juhu Beach');
    expect(getTarget('nowhere')).toBeUndefined();
  });

  it('does not forecast a crowd at a closed mall', () => {
    const mall = getPlace('phoenix-palladium')!;
    const slot = '2026-11-28T08:00';
    expect(mall.open && inWindow(slotIndex(slot), mall.open)).toBe(false);
    expect(forecastOccupancy(mall, slot, CALM_CONTEXT, EMPTY_COUNTERS).occ).toBe(0);
  });
});

describe('holidays', () => {
  it('falls back to fixed dates for a year that is not notified yet', () => {
    expect(holidaysFor('mumbai', 2031)).toEqual([
      '2031-01-26',
      '2031-02-19',
      '2031-04-14',
      '2031-05-01',
      '2031-08-15',
      '2031-10-02',
      '2031-12-25',
    ]);
  });

  it('knows the 2027 festivals of each state', () => {
    const vadodara = holidaysFor('vadodara', 2027);
    const mumbai = holidaysFor('mumbai', 2027);
    // Uttarayan, Janmashtami and Bestu Varas are Gujarat's; Shivaji Jayanti is Maharashtra's.
    for (const date of ['2027-01-14', '2027-08-25', '2027-10-30']) {
      expect(vadodara, date).toContain(date);
      expect(mumbai, date).not.toContain(date);
    }
    expect(mumbai).toContain('2027-02-19');
    expect(vadodara).not.toContain('2027-02-19');
    for (const list of [vadodara, mumbai]) {
      expect(list).toEqual(expect.arrayContaining(['2027-03-23', '2027-09-04', '2027-10-29']));
      expect(new Set(list).size).toBe(list.length);
    }
  });

  it('covers other states', () => {
    expect(holidaysFor('bengaluru', 2027)).toContain('2027-11-01');
    expect(holidaysFor('unknown', 2027)).toHaveLength(4);
  });
});

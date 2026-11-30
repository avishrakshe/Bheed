import { describe, expect, it } from 'vitest';
import { gridCell, haversineKm, nearest } from '../src/geo';
import {
  composeJourney,
  departureSlots,
  effortPenalty,
  lessCrowdedPct,
  PERSONAL,
  planRoutes,
  SUGGEST_MARGIN,
  tripTiming,
  typicalRoadMinutes,
  type JourneyInput,
} from '../src/journey';
import { slotAfterMinutes } from '../src/slots';
import { CALM_CONTEXT, type Place } from '../src/types';
import { beach, flat, line, roadway } from './fixtures';

const ORIGIN = { lat: 19.2, lng: 72.84 };
const SOUTH_BEACH: Place = { ...beach, id: 'south-beach', lat: 19.0, lng: 72.832 };

function input(overrides: Partial<JourneyInput> = {}): JourneyInput {
  const corridors = [line(), line({ id: 'bus', mode: 'bus', speedKmh: 15 }), roadway()];
  return {
    destination: SOUTH_BEACH,
    plan: planRoutes(ORIGIN, SOUTH_BEACH, corridors),
    desired: '2026-11-28T18:00',
    earliest: '2026-11-28T12:00',
    flexMins: 60,
    seed: 'device-1|2026-11-28T18:00',
    occAt: () => 0.5,
    contextAt: () => CALM_CONTEXT,
    ...overrides,
  };
}

describe('geo', () => {
  it('measures distances and finds the nearest point', () => {
    expect(haversineKm({ lat: 19, lng: 72.84 }, { lat: 19.1, lng: 72.84 })).toBeCloseTo(11.12, 1);
    expect(nearest({ lat: 19.09, lng: 72.84 }, line().stops)).toMatchObject({ index: 1 });
    expect(gridCell({ lat: 19.0988, lng: 72.8267 })).toBe('19.10,72.83');
  });
});

describe('route planning', () => {
  it('plans one route per available mode, road last', () => {
    const { routes, roadCorridor } = input().plan;
    expect(routes.map((r) => r.mode)).toEqual(['local', 'bus', 'road']);
    expect(roadCorridor?.id).toBe('road');
    const local = routes[0];
    expect(local).toMatchObject({ board: 0, alight: 2 });
    expect(local?.rideKm).toBeGreaterThan(22);
  });

  it('only rides forwards along a corridor', () => {
    const reverse = planRoutes(SOUTH_BEACH, ORIGIN, [line()]);
    expect(reverse.routes).toHaveLength(0);
  });

  it('skips corridors that are too far or too short', () => {
    const far = line({ stops: line().stops.map((s) => ({ ...s, lng: s.lng + 0.2 })) });
    const short = line({ id: 'stub', stops: [{ name: 'Only', lat: 19.2, lng: 72.84 }] });
    expect(planRoutes(ORIGIN, SOUTH_BEACH, [far, short]).routes).toHaveLength(0);
  });

  it('prefers the corridor with less walking', () => {
    const offset = line({
      id: 'offset',
      stops: line().stops.map((s) => ({ ...s, lng: s.lng + 0.02 })),
    });
    const { routes } = planRoutes(ORIGIN, SOUTH_BEACH, [offset, line()]);
    expect(routes[0]?.corridor.id).toBe('line');
    const reversed = planRoutes(ORIGIN, SOUTH_BEACH, [line(), offset]);
    expect(reversed.routes[0]?.corridor.id).toBe('line');
  });

  it('picks the road corridor nearest the trip', () => {
    const farRoad = roadway({ id: 'far-road', stops: [{ name: 'Far', lat: 20, lng: 74 }] });
    const emptyRoad = roadway({ id: 'empty-road', stops: [] });
    const plan = planRoutes(ORIGIN, SOUTH_BEACH, [farRoad, roadway(), emptyRoad]);
    expect(plan.roadCorridor?.id).toBe('road');
  });

  it('has no road option without road corridors', () => {
    const plan = planRoutes(ORIGIN, SOUTH_BEACH, [line()]);
    expect(plan.roadCorridor).toBeNull();
    expect(plan.routes.map((r) => r.mode)).toEqual(['local']);
  });
});

describe('timing', () => {
  it('stretches road time with congestion', () => {
    const free = typicalRoadMinutes(16, 0);
    expect(free.minutes).toBeCloseTo(30);
    expect(typicalRoadMinutes(16, 1).minutes).toBeCloseTo(78);
    expect(typicalRoadMinutes(16, 2).minutes).toBeCloseTo(78);
  });

  it('walks short legs and takes an auto for long ones', () => {
    const [local] = planRoutes({ lat: 19.2, lng: 72.86 }, SOUTH_BEACH, [line()]).routes;
    expect(local?.accessKm).toBeGreaterThan(1);
    const calm = tripTiming(local!, 0).timing;
    const jammed = tripTiming(local!, 1).timing;
    expect(jammed.accessMins).toBeGreaterThan(calm.accessMins);
    expect(jammed.rideMins).toBe(calm.rideMins);
  });

  it('slows buses in traffic but not trains', () => {
    const { routes } = input().plan;
    const bus = routes.find((r) => r.mode === 'bus')!;
    expect(tripTiming(bus, 1).timing.rideMins).toBeGreaterThan(tripTiming(bus, 0).timing.rideMins);
  });

  it('uses a live road estimate when one is given', () => {
    const road = input().plan.routes.find((r) => r.mode === 'road')!;
    const live = tripTiming(road, 0.5, { minutes: 50, freeFlowMinutes: 40, source: 'live' });
    expect(live.source).toBe('live');
    expect(live.timing.totalMins).toBe(54);
  });
});

describe('personal modes', () => {
  const ALL = ['local', 'bus', 'road', 'walk', 'cycle', 'bike', 'car'] as const;
  const corridors = () => [line(), line({ id: 'bus', mode: 'bus', speedKmh: 15 }), roadway()];
  const NEAR: Place = { ...SOUTH_BEACH, id: 'near', lat: 19.17, lng: 72.84 };

  it('only plans the modes asked for, door-to-door ones after transit', () => {
    const plan = planRoutes(ORIGIN, NEAR, corridors(), ALL);
    expect(plan.routes.map((r) => r.mode)).toEqual(['road', 'walk', 'cycle', 'bike', 'car']);
    expect(planRoutes(ORIGIN, NEAR, corridors(), ['bike']).routes.map((r) => r.mode)).toEqual([
      'bike',
    ]);
    // Walking 22 km is not offered; cycling still is.
    const far = planRoutes(ORIGIN, SOUTH_BEACH, corridors(), ['walk', 'cycle', 'local']);
    expect(far.routes.map((r) => r.mode)).toEqual(['local']);
    expect(planRoutes(ORIGIN, NEAR, [line()], ['walk']).routes).toHaveLength(0);
  });

  it('times each mode by its own speed, wait and traffic', () => {
    const plan = planRoutes(ORIGIN, NEAR, corridors(), ALL);
    const route = (mode: string) => plan.routes.find((r) => r.mode === mode)!;
    const walk = tripTiming(route('walk'), 1).timing;
    expect(walk.waitMins).toBe(0);
    expect(walk.totalMins).toBeCloseTo((route('walk').rideKm / 4.5) * 60);
    // Walking and cycling ignore traffic; bikes feel some of it, cars all of it.
    expect(tripTiming(route('cycle'), 1).timing.rideMins).toBe(
      tripTiming(route('cycle'), 0).timing.rideMins,
    );
    const bikeDelay =
      tripTiming(route('bike'), 1).timing.rideMins / tripTiming(route('bike'), 0).timing.rideMins;
    const carDelay =
      tripTiming(route('car'), 1).timing.rideMins / tripTiming(route('car'), 0).timing.rideMins;
    expect(bikeDelay).toBeGreaterThan(1);
    expect(carDelay).toBeGreaterThan(bikeDelay);
    expect(tripTiming(route('car'), 0).timing.waitMins).toBe(8);
  });

  it('feels the street crowd on foot and the jam in a car', () => {
    const result = composeJourney(
      input({
        destination: NEAR,
        plan: planRoutes(ORIGIN, NEAR, corridors(), ALL),
        occAt: () => 0.8,
      }),
    );
    const at = (mode: string) => result.byMode.find((o) => o.mode === mode)!;
    expect(at('walk').originLegCrowd).toBeCloseTo(0.4);
    expect(at('car').originLegCrowd).toBeCloseTo(0.8);
    expect(at('walk').reasons).not.toContain('office_out');
    expect(at('car').reasons).toEqual(['office_out']);
  });

  it('warns about rain in the open and penalises it', () => {
    const plan = planRoutes(ORIGIN, NEAR, corridors(), ['walk', 'car']);
    const dry = composeJourney(input({ destination: NEAR, plan }));
    const wet = composeJourney(
      input({ destination: NEAR, plan, contextAt: () => ({ rainMmPerHour: 2, holiday: false }) }),
    );
    const walk = (r: typeof dry) => r.byMode.find((o) => o.mode === 'walk')!;
    expect(walk(wet).reasons).toContain('rain_exposed');
    expect(walk(wet).score - walk(dry).score).toBeCloseTo(0.25);
    expect(wet.byMode.find((o) => o.mode === 'car')!.reasons).toContain('rain');
  });

  it('adds an effort penalty for long walks and rides only', () => {
    expect(effortPenalty('walk', 20)).toBe(0);
    expect(effortPenalty('walk', 50)).toBeCloseTo(0.1);
    expect(effortPenalty('cycle', 500)).toBe(0.3);
    expect(effortPenalty('car', 500)).toBe(0);
    const plan = planRoutes(ORIGIN, { ...NEAR, lat: 19.16 }, corridors(), ['walk']);
    const walk = composeJourney(input({ destination: { ...NEAR, lat: 19.16 }, plan })).byMode[0]!;
    expect(walk.reasons).toContain('long_effort');
    expect(PERSONAL.walk.maxKm).toBeLessThan(PERSONAL.cycle.maxKm);
  });

  it('uses a live road estimate for cars as well as cabs', () => {
    const plan = planRoutes(ORIGIN, NEAR, corridors(), ['car']);
    const result = composeJourney(
      input({
        destination: NEAR,
        plan,
        roadEstimate: () => ({ minutes: 40, freeFlowMinutes: 30, source: 'live' }),
      }),
    );
    expect(result.byMode[0]?.trafficSource).toBe('live');
    expect(result.byMode[0]?.timing.totalMins).toBe(48);
  });
});

describe('departure slots', () => {
  it('covers ±flex and drops slots that have passed', () => {
    expect(departureSlots('2026-11-28T18:00', '2026-11-28T12:00', 60)).toHaveLength(5);
    expect(departureSlots('2026-11-28T18:00', '2026-11-28T18:00', 60)).toEqual([
      '2026-11-28T18:00',
      '2026-11-28T18:30',
      '2026-11-28T19:00',
    ]);
  });
});

describe('journey composer', () => {
  it('returns ranked options, one card per mode and a suggestion', () => {
    const result = composeJourney(input());
    expect(result.options).toHaveLength(15);
    expect(result.byMode.map((o) => o.mode).sort()).toEqual(['bus', 'local', 'road']);
    expect(result.byMode.every((o) => o.depart === '2026-11-28T18:00')).toBe(true);
    for (let i = 1; i < result.options.length; i++) {
      expect(result.options[i]!.score).toBeGreaterThanOrEqual(result.options[i - 1]!.score);
    }
    expect(result.suggestion).not.toBeNull();
    expect(result.suggestion!.share).toBeGreaterThan(0);
    expect(result.baseline).not.toBeNull();
  });

  it('computes the arrival slot from departure plus travel time', () => {
    const result = composeJourney(input());
    for (const option of result.options) {
      expect(option.arrive).toBe(slotAfterMinutes(option.depart, option.timing.totalMins));
    }
    const local = result.byMode.find((o) => o.mode === 'local')!;
    expect(local.timing.totalMins).toBeGreaterThan(30);
    expect(local.arrive > local.depart).toBe(true);
  });

  it('arrives on the next day when leaving just before midnight', () => {
    const result = composeJourney(
      input({ desired: '2026-11-28T23:30', earliest: '2026-11-28T23:30', flexMins: 0 }),
    );
    const local = result.byMode.find((o) => o.mode === 'local')!;
    expect(local.arrive.startsWith('2026-11-29')).toBe(true);
  });

  it('scores 0.5·origin leg + 0.3·traffic + 0.2·destination', () => {
    const result = composeJourney(
      input({ occAt: (id) => (id === 'south-beach' ? 0.9 : id === 'road' ? 0 : 0.3) }),
    );
    const local = result.byMode.find((o) => o.mode === 'local')!;
    expect(local.score).toBeCloseTo(0.5 * 0.3 + 0.3 * local.trafficDelayRatio + 0.2 * 0.9);
    expect(local.crowdIndex).toBeCloseTo(0.6);
  });

  it('gives the same device the same suggestion and spreads different devices', () => {
    const a = composeJourney(input()).suggestion?.id;
    expect(composeJourney(input()).suggestion?.id).toBe(a);
    const picks = new Set(
      Array.from(
        { length: 50 },
        (_, i) => composeJourney(input({ seed: `d${i}|x` })).suggestion?.id,
      ),
    );
    expect(picks.size).toBeGreaterThanOrEqual(3);
  });

  it('never suggests a packed option when a roomier one is close', () => {
    // Bus just past the packed line, so its score stays within SUGGEST_MARGIN of the train's.
    const occAt = (id: string) => (id === 'bus' ? 0.62 : 0.5);
    const seeds = Array.from({ length: 60 }, (_, i) => `d${i}|x`);
    const picks = seeds.map((seed) => composeJourney(input({ occAt, seed })).suggestion!);
    expect(composeJourney(input({ occAt })).byMode.map((o) => o.mode)).toContain('bus');
    expect(picks.map((p) => p.mode)).not.toContain('bus');
    // Still anti-herd: people are spread across the roomy options' departure times.
    expect(new Set(picks.map((p) => p.id)).size).toBeGreaterThanOrEqual(3);
  });

  it('keeps suggestions near the best option, and still suggests when everything is packed', () => {
    const quietTrain = (id: string) => (id === 'line' ? 0.1 : 0.95);
    const picks = Array.from(
      { length: 40 },
      (_, i) => composeJourney(input({ occAt: quietTrain, seed: `d${i}|y` })).suggestion!,
    );
    const best = composeJourney(input({ occAt: quietTrain })).options[0]!;
    expect(picks.every((p) => p.score <= best.score + SUGGEST_MARGIN)).toBe(true);
    expect(composeJourney(input({ occAt: () => 0.95 })).suggestion).not.toBeNull();
  });

  it('respects service hours and opening hours', () => {
    const corridors = [line({ service: { from: 37, to: 40 } })];
    // Trip takes ~65 min; the place closes at 20:00.
    const open = { ...SOUTH_BEACH, open: { from: 0, to: 40 } };
    const result = composeJourney(
      input({ destination: open, plan: planRoutes(ORIGIN, open, corridors) }),
    );
    // Service starts 18:30; leaving at 19:00 would arrive after closing.
    expect(result.options.map((o) => o.depart)).toEqual(['2026-11-28T18:30']);
  });

  it('explains why with peak tags, rain and holidays', () => {
    const result = composeJourney(
      input({ contextAt: () => ({ rainMmPerHour: 3, holiday: true }) }),
    );
    const local = result.byMode.find((o) => o.mode === 'local')!;
    expect(local.reasons).toEqual(['office_out', 'rain', 'holiday']);
    const morning = composeJourney(
      input({ desired: '2026-11-28T09:00', earliest: '2026-11-28T06:00' }),
    );
    expect(morning.byMode.find((o) => o.mode === 'road')?.reasons).toEqual(['office_in']);
  });

  it('marks road options that used live traffic', () => {
    const result = composeJourney(
      input({ roadEstimate: () => ({ minutes: 40, freeFlowMinutes: 30, source: 'live' }) }),
    );
    expect(result.byMode.find((o) => o.mode === 'road')?.trafficSource).toBe('live');
    expect(result.byMode.find((o) => o.mode === 'local')?.trafficSource).toBe('typical');
  });

  it('works without any road corridor', () => {
    const result = composeJourney(input({ plan: planRoutes(ORIGIN, SOUTH_BEACH, [line()]) }));
    expect(result.byMode.map((o) => o.mode)).toEqual(['local']);
    expect(result.byMode[0]?.boardStop).toBe('North');
    expect(result.byMode[0]?.alightStop).toBe('South');
  });

  it('picks the slot nearest the desired time per mode when it is unavailable', () => {
    const result = composeJourney(
      input({
        plan: planRoutes(ORIGIN, SOUTH_BEACH, [
          line({ service: { from: 34, to: 35 } }),
          line({ id: 'late', service: { from: 37, to: 38 } }),
        ]),
      }),
    );
    expect(result.byMode[0]?.depart).toBe('2026-11-28T17:00');
  });

  it('reports how much less crowded the suggestion is', () => {
    const quietLater = (id: string, slot: string): number =>
      id === 'line' && slot !== '2026-11-28T18:00' ? 0.05 : 0.8;
    const result = composeJourney(input({ occAt: quietLater }));
    expect(result.lessCrowdedPct).not.toBeNull();
    expect(result.lessCrowdedPct!).toBeGreaterThanOrEqual(0);
  });

  it('returns an empty answer when nothing is possible', () => {
    const result = composeJourney(input({ plan: { routes: [], roadCorridor: null } }));
    expect(result).toEqual({
      options: [],
      byMode: [],
      suggestion: null,
      baseline: null,
      lessCrowdedPct: null,
    });
  });

  it('does not claim "less crowded" when there is no real crowd', () => {
    const result = composeJourney(input({ occAt: () => 0.1 }));
    expect(result.lessCrowdedPct).toBeNull();
    expect(lessCrowdedPct({ crowdIndex: 0.3 }, { crowdIndex: 0.6 })).toBe(50);
    expect(lessCrowdedPct({ crowdIndex: 0.7 }, { crowdIndex: 0.6 })).toBe(0);
    expect(lessCrowdedPct(null, { crowdIndex: 0.6 })).toBeNull();
  });

  it('uses curves only through occAt', () => {
    const corridors = [line({ curves: { weekday: flat(1), weekend: flat(1) } })];
    const result = composeJourney(input({ plan: planRoutes(ORIGIN, SOUTH_BEACH, corridors) }));
    expect(result.byMode[0]?.originLegCrowd).toBe(0.5);
  });
});

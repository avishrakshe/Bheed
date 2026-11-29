import { describe, expect, it } from 'vitest';
import {
  confidenceOf,
  contextMultiplier,
  crowdLevel,
  forecastOccupancy,
  forecastSeries,
  forecastSlot,
} from '../src/forecast';
import { daySlots } from '../src/slots';
import { CALM_CONTEXT } from '../src/types';
import { counters, flat, target } from './fixtures';

const WEEKDAY = '2026-11-27T18:00'; // Friday
const SATURDAY = '2026-11-28T18:00';

describe('baseline', () => {
  it('reads the weekday or weekend curve at the slot', () => {
    const t = target();
    expect(forecastOccupancy(t, WEEKDAY, CALM_CONTEXT, counters()).occ).toBeCloseTo(0.4);
    expect(forecastOccupancy(t, SATURDAY, CALM_CONTEXT, counters()).occ).toBeCloseTo(0.6);
  });

  it('treats a missing curve value as empty', () => {
    const t = target({ curves: { weekday: [], weekend: [] } });
    expect(forecastOccupancy(t, WEEKDAY, CALM_CONTEXT, counters()).occ).toBe(0);
  });
});

describe('context: rain moves transit and beaches in opposite directions', () => {
  const heavy = { rainMmPerHour: 5, holiday: false };
  const light = { rainMmPerHour: 1, holiday: false };

  it('raises transit and empties outdoor spots in heavy rain', () => {
    expect(contextMultiplier('transit', heavy)).toBeCloseTo(1.12);
    expect(contextMultiplier('outdoor', heavy)).toBeCloseTo(0.7);
    expect(contextMultiplier('indoor', heavy)).toBe(1);
    const transit = forecastOccupancy(target(), WEEKDAY, heavy, counters()).occ;
    const beach = forecastOccupancy(
      target({ exposure: 'outdoor' }),
      WEEKDAY,
      heavy,
      counters(),
    ).occ;
    expect(transit).toBeGreaterThan(0.4);
    expect(beach).toBeLessThan(0.4);
  });

  it('applies the smaller light-rain factors', () => {
    expect(contextMultiplier('transit', light)).toBeCloseTo(1.05);
    expect(contextMultiplier('outdoor', light)).toBeCloseTo(0.85);
    expect(contextMultiplier('indoor', light)).toBe(1);
    expect(contextMultiplier('transit', { rainMmPerHour: 0.29, holiday: false })).toBe(1);
  });

  it('empties transit and fills places on a holiday', () => {
    const holiday = { rainMmPerHour: 0, holiday: true };
    expect(contextMultiplier('transit', holiday)).toBeCloseTo(0.75);
    expect(contextMultiplier('outdoor', holiday)).toBeCloseTo(1.25);
    expect(contextMultiplier('indoor', holiday)).toBeCloseTo(1.25);
  });
});

describe('live signals', () => {
  it('pulls the forecast towards what riders report', () => {
    const t = target();
    const quiet = forecastOccupancy(t, WEEKDAY, CALM_CONTEXT, counters()).occ;
    const packed = forecastOccupancy(t, WEEKDAY, CALM_CONTEXT, counters({ packed: 3 })).occ;
    // w = 3/6 = 0.5 → 0.5·0.4 + 0.5·0.92
    expect(packed).toBeCloseTo(0.66);
    expect(packed).toBeGreaterThan(quiet);
    const seats = forecastOccupancy(t, WEEKDAY, CALM_CONTEXT, counters({ seat: 3 })).occ;
    expect(seats).toBeLessThan(quiet);
  });

  it('adds app demand from plans, suggestions and views', () => {
    const occ = forecastOccupancy(
      target(),
      WEEKDAY,
      CALM_CONTEXT,
      counters({ plans: 10, assigned: 10, views: 10 }),
    ).occ;
    expect(occ).toBeCloseTo(0.4 + (10 + 6 + 3) / 100);
  });

  it('clamps occupancy to 0..1', () => {
    expect(forecastOccupancy(target(), WEEKDAY, CALM_CONTEXT, counters({ plans: 500 })).occ).toBe(
      1,
    );
  });
});

describe('levels and confidence', () => {
  it('maps occupancy to crowd levels at the documented thresholds', () => {
    expect(crowdLevel(0.34)).toBe('seats_likely');
    expect(crowdLevel(0.35)).toBe('standing_room');
    expect(crowdLevel(0.6)).toBe('packed');
    expect(crowdLevel(0.85)).toBe('avoid');
  });

  it('grows confidence with reports and plans', () => {
    expect(confidenceOf(counters())).toBe('low');
    expect(confidenceOf(counters({ seat: 1, plans: 2 }))).toBe('medium');
    expect(confidenceOf(counters({ packed: 4, standing: 3, plans: 3 }))).toBe('high');
    expect(confidenceOf(counters({ views: 50 }))).toBe('low');
  });

  it('builds a slot forecast with its signals', () => {
    const f = forecastSlot(target(), SATURDAY, CALM_CONTEXT, counters({ plans: 1 }));
    expect(f).toMatchObject({ slot: SATURDAY, base: 0.6, level: 'packed', confidence: 'low' });
    expect(f.signals.plans).toBe(1);
  });
});

describe('series smoothing', () => {
  const slots = daySlots('2026-11-27');
  const t = target({ curves: { weekday: flat(0.2), weekend: flat(0.2) } });

  it('leaves baseline-only slots untouched', () => {
    const series = forecastSeries(
      t,
      slots,
      () => CALM_CONTEXT,
      () => counters(),
    );
    expect(series).toHaveLength(48);
    expect(series.every((s) => Math.abs(s.occ - 0.2) < 1e-9)).toBe(true);
  });

  it('halves a one-slot live spike to damp overreaction', () => {
    const spike = slots[10];
    const series = forecastSeries(
      t,
      slots,
      () => CALM_CONTEXT,
      (slot) => (slot === spike ? counters({ packed: 9 }) : counters()),
    );
    const raw = forecastSlot(t, spike as string, CALM_CONTEXT, counters({ packed: 9 })).occ;
    expect(series[10]?.occ).toBeCloseTo(0.2 + (raw - 0.2) / 2);
    expect(series[10]?.level).toBe('standing_room');
  });

  it('keeps a sustained live signal and never bends the baseline', () => {
    const rising = target({
      curves: { weekday: flat(0).map((_, i) => i / 100), weekend: flat(0) },
    });
    const series = forecastSeries(
      rising,
      slots,
      () => CALM_CONTEXT,
      () => counters({ plans: 10 }),
    );
    // Every slot carries the same +0.1 demand, so smoothing leaves base + 0.1.
    expect(series[20]?.occ).toBeCloseTo(0.2 + 0.1);
    expect(series[30]?.occ).toBeCloseTo(0.3 + 0.1);
  });

  it('cannot smooth the first slot of a series', () => {
    const series = forecastSeries(
      t,
      slots,
      () => CALM_CONTEXT,
      () => counters({ packed: 9 }),
    );
    expect(series[0]?.occ).toBeCloseTo(
      forecastSlot(t, slots[0] as string, CALM_CONTEXT, counters({ packed: 9 })).occ,
    );
  });
});

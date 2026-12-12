import { describe, expect, it } from 'vitest';
import en from '../src/lib/i18n/en.json';
import gu from '../src/lib/i18n/gu.json';
import hi from '../src/lib/i18n/hi.json';
import mr from '../src/lib/i18n/mr.json';
import { arrivalLabel, clockLabel, duration, pct, timeLabel } from '../src/lib/format';
import { desiredSlot, nextWeekendDate } from '../src/lib/when';
import simulation from '../src/data/simulation.json';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('dictionaries', () => {
  it('Gujarati has every English key with the same placeholders', () => {
    const dict = gu as Record<string, string>;
    expect(Object.keys(dict).sort()).toEqual(Object.keys(en).sort());
    for (const [key, value] of Object.entries(en)) {
      expect(placeholders(dict[key] ?? ''), key).toEqual(placeholders(value));
    }
  });

  it('Hindi and Marathi keys exist in English, with the same placeholders', () => {
    const english = en as Record<string, string>;
    for (const dict of [hi, mr] as Record<string, string>[]) {
      for (const [key, value] of Object.entries(dict)) {
        expect(english[key], key).toBeDefined();
        expect(placeholders(value), key).toEqual(placeholders(english[key] ?? ''));
      }
    }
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

describe('simulation data used by the site', () => {
  it('shows the herd peak well above the anti-herd peak', () => {
    expect(simulation.bheed.assignments).toHaveLength(simulation.scenario.users);
    expect(simulation.normal.peak).toBeGreaterThan(simulation.bheed.peak + 0.1);
    expect(new Set(simulation.bheed.assignments).size).toBe(5);
  });
});

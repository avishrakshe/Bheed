import { describe, expect, it } from 'vitest';
import { hashToUnit } from '../src/hash';
import { candidateWeight, recommend, weighCandidates } from '../src/recommend';

const gates = [-60, -30, 0, 30, 60].map((offsetMins, i) => ({
  value: `gate-${i}`,
  offsetMins,
  occ: [0.4, 0.5, 0.7, 0.75, 0.6][i] as number,
}));

describe('hash', () => {
  it('is deterministic and in [0, 1)', () => {
    expect(hashToUnit('device-1|2026-11-28T18:00')).toBe(hashToUnit('device-1|2026-11-28T18:00'));
    for (let i = 0; i < 200; i++) {
      const u = hashToUnit(`device-${i}`);
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThan(1);
    }
  });

  it('spreads near-identical inputs', () => {
    expect(Math.abs(hashToUnit('a1') - hashToUnit('a2'))).toBeGreaterThan(0.01);
  });
});

describe('weights', () => {
  it('prefers room and closeness', () => {
    expect(candidateWeight(0.2, 0, 60)).toBeGreaterThan(candidateWeight(0.8, 0, 60));
    expect(candidateWeight(0.5, 0, 60)).toBeGreaterThan(candidateWeight(0.5, 60, 60));
  });

  it('never drops a weight to zero', () => {
    expect(candidateWeight(1.5, 600, 30)).toBeCloseTo(0.02 ** 2 * 0.05);
  });

  it('turns weights into shares that sum to one', () => {
    const shares = weighCandidates(gates, 60).map((c) => c.share);
    expect(shares.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });
});

describe('anti-herd recommender', () => {
  it('returns nothing without candidates', () => {
    expect(recommend([], 60, 'x')).toBeNull();
  });

  it('returns the only candidate when there is one', () => {
    expect(recommend([gates[0] as (typeof gates)[number]], 60, 'x')?.value).toBe('gate-0');
  });

  it('is deterministic per device', () => {
    const first = recommend(gates, 60, 'device-42|2026-11-28T18:00');
    for (let i = 0; i < 5; i++) {
      expect(recommend(gates, 60, 'device-42|2026-11-28T18:00')?.value).toBe(first?.value);
    }
  });

  it('spreads 50 devices across at least 3 slots', () => {
    const picks = new Set(
      Array.from({ length: 50 }, (_, i) => recommend(gates, 60, `device-${i}|18:00`)?.value),
    );
    expect(picks.size).toBeGreaterThanOrEqual(3);
  });

  it('sends more people where there is more room', () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < 2000; i++) {
      const pick = recommend(gates, 60, `d${i}`)?.value as string;
      counts.set(pick, (counts.get(pick) ?? 0) + 1);
    }
    expect(counts.get('gate-0') ?? 0).toBeGreaterThan(counts.get('gate-3') ?? 0);
  });
});

import { describe, expect, it } from 'vitest';
import { PARADOX_MIN_EVIDENCE, paradoxBadge } from '../src/paradox';

const base = { weekend: true, typicalPlansForSlot: 20, dayEvidence: 40 };

describe('weekend paradox', () => {
  it('uses the 0.6 and 1.4 intent-ratio thresholds', () => {
    expect(paradoxBadge({ ...base, plansForSlot: 11 })).toBe('quieter');
    expect(paradoxBadge({ ...base, plansForSlot: 12 })).toBeNull();
    expect(paradoxBadge({ ...base, plansForSlot: 28 })).toBeNull();
    expect(paradoxBadge({ ...base, plansForSlot: 29 })).toBe('busier');
  });

  it('catches the day everyone stayed home', () => {
    expect(paradoxBadge({ ...base, plansForSlot: 8 })).toBe('quieter');
  });

  it('only calls a quiet day on weekends', () => {
    expect(paradoxBadge({ ...base, weekend: false, plansForSlot: 8 })).toBeNull();
  });

  it('flags a busier than usual slot on any day', () => {
    expect(paradoxBadge({ ...base, plansForSlot: 30 })).toBe('busier');
    expect(paradoxBadge({ ...base, weekend: false, plansForSlot: 30 })).toBe('busier');
  });

  it('stays silent in the normal band', () => {
    expect(paradoxBadge({ ...base, plansForSlot: 20 })).toBeNull();
  });

  it('needs enough evidence before saying anything', () => {
    expect(
      paradoxBadge({ ...base, plansForSlot: 0, dayEvidence: PARADOX_MIN_EVIDENCE - 1 }),
    ).toBeNull();
  });

  it('ignores slots that normally get almost no plans', () => {
    expect(paradoxBadge({ ...base, plansForSlot: 0, typicalPlansForSlot: 1.5 })).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import {
  addSlots,
  daySlots,
  epochSeconds,
  inWindow,
  isDateKey,
  isSlotKey,
  isWeekend,
  slotAfterMinutes,
  slotDate,
  slotIndex,
  slotInstant,
  slotKeyAt,
  slotsBetween,
  slotTimeLabel,
} from '../src/slots';

describe('IST handling', () => {
  it('maps a UTC instant to the IST slot that contains it', () => {
    // 12:40 UTC = 18:10 IST
    expect(slotKeyAt(new Date('2026-11-28T12:40:00Z'))).toBe('2026-11-28T18:00');
    // 18:29:59 UTC = 23:59:59 IST, still the same IST day
    expect(slotKeyAt(new Date('2026-11-28T18:29:59Z'))).toBe('2026-11-28T23:30');
    // 18:30 UTC = midnight IST, the next day
    expect(slotKeyAt(new Date('2026-11-28T18:30:00Z'))).toBe('2026-11-29T00:00');
  });

  it('round-trips slot keys through instants', () => {
    expect(slotInstant('2026-11-28T18:00').toISOString()).toBe('2026-11-28T12:30:00.000Z');
    expect(slotKeyAt(slotInstant('2027-01-01T00:30'))).toBe('2027-01-01T00:30');
  });

  it('decides the weekend in IST, not UTC', () => {
    // Saturday 00:00 IST is still Friday in UTC
    expect(isWeekend('2026-11-28T00:00')).toBe(true);
    expect(isWeekend('2026-11-29T23:30')).toBe(true);
    expect(isWeekend('2026-11-30T00:00')).toBe(false);
    expect(isWeekend('2026-11-27T23:30')).toBe(false);
  });
});

describe('slot math across midnight', () => {
  it('adds slots over midnight, month and year ends', () => {
    expect(addSlots('2026-11-28T23:30', 1)).toBe('2026-11-29T00:00');
    expect(addSlots('2026-11-29T00:00', -1)).toBe('2026-11-28T23:30');
    expect(addSlots('2026-12-31T23:30', 2)).toBe('2027-01-01T00:30');
    expect(addSlots('2028-02-28T23:30', 1)).toBe('2028-02-29T00:00');
  });

  it('counts slots between keys in both directions', () => {
    expect(slotsBetween('2026-11-28T23:00', '2026-11-29T01:00')).toBe(4);
    expect(slotsBetween('2026-11-29T01:00', '2026-11-28T23:00')).toBe(-4);
  });

  it('finds the slot a number of minutes later', () => {
    expect(slotAfterMinutes('2026-11-28T23:30', 45)).toBe('2026-11-29T00:00');
    expect(slotAfterMinutes('2026-11-28T18:00', 29)).toBe('2026-11-28T18:00');
    expect(slotAfterMinutes('2026-11-28T18:00', 30)).toBe('2026-11-28T18:30');
  });

  it('lists the 48 slots of a day', () => {
    const slots = daySlots('2026-11-28');
    expect(slots).toHaveLength(48);
    expect(slots[0]).toBe('2026-11-28T00:00');
    expect(slots[47]).toBe('2026-11-28T23:30');
    expect(slots.map(slotIndex)).toEqual(Array.from({ length: 48 }, (_, i) => i));
  });

  it('handles windows that wrap past midnight', () => {
    const lateNight = { from: 8, to: 2 };
    expect(inWindow(0, lateNight)).toBe(true);
    expect(inWindow(1, lateNight)).toBe(true);
    expect(inWindow(2, lateNight)).toBe(false);
    expect(inWindow(7, lateNight)).toBe(false);
    expect(inWindow(8, lateNight)).toBe(true);
    expect(inWindow(47, lateNight)).toBe(true);
    const day = { from: 21, to: 44 };
    expect(inWindow(20, day)).toBe(false);
    expect(inWindow(21, day)).toBe(true);
    expect(inWindow(44, day)).toBe(false);
  });
});

describe('validation and labels', () => {
  it('accepts only real, aligned slot keys', () => {
    expect(isSlotKey('2026-11-28T18:30')).toBe(true);
    expect(isSlotKey('2026-11-28T18:15')).toBe(false);
    expect(isSlotKey('2026-02-30T10:00')).toBe(false);
    expect(isSlotKey('2026-11-28 18:00')).toBe(false);
    expect(isSlotKey('2026-11-28T24:00')).toBe(false);
  });

  it('accepts only real dates', () => {
    expect(isDateKey('2028-02-29')).toBe(true);
    expect(isDateKey('2026-02-29')).toBe(false);
    expect(isDateKey('2026-1-01')).toBe(false);
  });

  it('formats labels, dates and epochs', () => {
    expect(slotTimeLabel(0)).toBe('00:00');
    expect(slotTimeLabel(37)).toBe('18:30');
    expect(slotDate('2026-11-28T18:30')).toBe('2026-11-28');
    expect(epochSeconds(new Date('1970-01-01T00:01:00.900Z'))).toBe(60);
  });
});

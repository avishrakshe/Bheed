import type { SlotWindow } from './types';

/**
 * Slot math. A slot is a 30-minute window in India Standard Time (UTC+5:30, no daylight saving),
 * written as a key like "2026-11-28T18:00". All arithmetic goes through UTC instants so it is
 * correct across midnight, month ends and leap years regardless of the host time zone.
 */

export type SlotKey = string;

export const SLOT_MINUTES = 30;
export const SLOTS_PER_DAY = 48;

const IST_OFFSET_MS = 330 * 60_000;
const SLOT_MS = SLOT_MINUTES * 60_000;
const SLOT_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):(00|30)$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (n: number): string => String(n).padStart(2, '0');

/** The slot that contains `instant`. */
export function slotKeyAt(instant: Date): SlotKey {
  const floored = Math.floor((instant.getTime() + IST_OFFSET_MS) / SLOT_MS) * SLOT_MS;
  const ist = new Date(floored);
  return (
    `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}` +
    `T${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}`
  );
}

/** True when `value` is a well-formed slot key for a real calendar date. */
export function isSlotKey(value: string): boolean {
  const match = SLOT_KEY_RE.exec(value);
  if (!match) return false;
  return slotKeyAt(slotInstant(value)) === value;
}

/** True when `value` is a real YYYY-MM-DD date. */
export function isDateKey(value: string): boolean {
  return DATE_RE.test(value) && isSlotKey(`${value}T00:00`);
}

/** UTC instant at which the slot starts. Assumes a valid key. */
export function slotInstant(key: SlotKey): Date {
  const part = (from: number, to: number): number => Number(key.slice(from, to));
  const utc = Date.UTC(part(0, 4), part(5, 7) - 1, part(8, 10), part(11, 13), part(14, 16));
  return new Date(utc - IST_OFFSET_MS);
}

export function addSlots(key: SlotKey, count: number): SlotKey {
  return slotKeyAt(new Date(slotInstant(key).getTime() + count * SLOT_MS));
}

/** Slot that contains the moment `minutes` after the start of `key`. */
export function slotAfterMinutes(key: SlotKey, minutes: number): SlotKey {
  return slotKeyAt(new Date(slotInstant(key).getTime() + minutes * 60_000));
}

/** Number of slots from `from` to `to` (negative when `to` is earlier). */
export function slotsBetween(from: SlotKey, to: SlotKey): number {
  return Math.round((slotInstant(to).getTime() - slotInstant(from).getTime()) / SLOT_MS);
}

/** 0..47 position of the slot within its IST day. */
export function slotIndex(key: SlotKey): number {
  const hours = Number(key.slice(11, 13));
  const minutes = Number(key.slice(14, 16));
  return hours * 2 + minutes / SLOT_MINUTES;
}

/** IST calendar date of the slot, YYYY-MM-DD. */
export function slotDate(key: SlotKey): string {
  return key.slice(0, 10);
}

/** Saturday or Sunday in IST. */
export function isWeekend(key: SlotKey): boolean {
  const day = new Date(`${slotDate(key)}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

/** All 48 slot keys of an IST date. */
export function daySlots(date: string): SlotKey[] {
  const first = `${date}T00:00`;
  return Array.from({ length: SLOTS_PER_DAY }, (_, i) => addSlots(first, i));
}

/** Whether a slot index falls inside a window that may wrap past midnight. */
export function inWindow(index: number, window: SlotWindow): boolean {
  return window.from <= window.to
    ? index >= window.from && index < window.to
    : index >= window.from || index < window.to;
}

/** "18:00"-style label for a slot index. */
export function slotTimeLabel(index: number): string {
  return `${pad(Math.floor(index / 2))}:${index % 2 === 0 ? '00' : '30'}`;
}

/** Unix epoch seconds, as used by DynamoDB TTL. */
export function epochSeconds(instant: Date): number {
  return Math.floor(instant.getTime() / 1000);
}

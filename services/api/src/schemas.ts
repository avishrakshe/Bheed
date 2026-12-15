import { isDateKey, isSlotKey, MODES, type Mode, type REPORT_LEVELS } from '@bheed/core';
import { z } from 'zod';

const id = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9-]+$/, 'Expected a lowercase id');
const deviceId = z.uuid('Expected an anonymous device UUID');
const slot = z.string().refine(isSlotKey, 'Expected a 30-minute IST slot like 2026-11-28T18:00');
const date = z.string().refine(isDateKey, 'Expected a date like 2026-11-28');

export const placesQuery = z.object({ cityId: id });

export const placeQuery = z.object({ id });

export const hiddenQuery = z.object({ cityId: id.optional() });

export const reelsQuery = z.object({
  tag: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{2,40}$/, 'Expected a hashtag without #')
    .default('hiddengemsofgujarat'),
});

export const forecastQuery = z.object({ id, date });

export const journeyBody = z.object({
  deviceId,
  cityId: id,
  origin: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  destinationId: id,
  desired: slot,
  flexMins: z.number().int().min(30).max(120).multipleOf(30),
  /** Ways the person is willing to travel; omitted means public transport and cabs. */
  modes: z
    .array(z.enum(MODES as readonly [Mode, ...Mode[]]))
    .min(1)
    .max(MODES.length)
    .optional(),
});

export const mapQuery = z.object({
  cityId: id,
  hours: z.coerce.number().int().min(1).max(24).default(12),
});

export const reportBody = z.object({
  deviceId,
  id,
  level: z.enum(['seat', 'standing', 'packed'] satisfies typeof REPORT_LEVELS),
});

export const planBody = z.object({ deviceId, id, slot });

/** One page or screen view. Pages are short names like "home", "explore" or "place/juhu-beach". */
export const viewBody = z.object({
  deviceId,
  platform: z.enum(['web', 'app']),
  page: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9/_-]{0,63}$/, 'Expected a short page name like "explore"'),
});

export const analyticsQuery = z.object({
  key: z.string().min(1).max(200),
  days: z.coerce.number().int().min(1).max(90).default(30),
});

export type JourneyBody = z.infer<typeof journeyBody>;
export type ReportBody = z.infer<typeof reportBody>;
export type PlanBody = z.infer<typeof planBody>;
export type ViewBody = z.infer<typeof viewBody>;

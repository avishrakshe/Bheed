import { isWeekend, slotIndex, type SlotKey } from './slots';
import type {
  Confidence,
  Counters,
  CrowdLevel,
  Exposure,
  ForecastTarget,
  SlotContext,
} from './types';

export interface SlotForecast {
  slot: SlotKey;
  /** Predicted occupancy, 0..1. */
  occ: number;
  level: CrowdLevel;
  confidence: Confidence;
  /** Seeded baseline before context and live signals. */
  base: number;
  signals: Counters;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** Multiplier for weather and holidays, by how exposed the target is. */
export function contextMultiplier(exposure: Exposure, context: SlotContext): number {
  let factor = 1;
  const rain = context.rainMmPerHour;
  if (rain > 2) factor *= exposure === 'transit' ? 1.12 : exposure === 'outdoor' ? 0.7 : 1;
  else if (rain >= 0.3) factor *= exposure === 'transit' ? 1.05 : exposure === 'outdoor' ? 0.85 : 1;
  if (context.holiday) factor *= exposure === 'transit' ? 0.75 : 1.25;
  return factor;
}

export function crowdLevel(occ: number): CrowdLevel {
  if (occ < 0.35) return 'seats_likely';
  if (occ < 0.6) return 'standing_room';
  if (occ < 0.85) return 'packed';
  return 'avoid';
}

export function confidenceOf(counters: Counters): Confidence {
  const signals = counters.seat + counters.standing + counters.packed + counters.plans;
  if (signals >= 10) return 'high';
  if (signals >= 3) return 'medium';
  return 'low';
}

export interface OccupancyParts {
  /** Seeded baseline value. */
  base: number;
  /** Baseline × weather and holiday context. */
  contextual: number;
  /** Shift from rider reports (blended in with weight n / (n + 3)). */
  reportShift: number;
  /** Shift from app demand: plans + 0.6·assigned + 0.3·views, over app capacity. */
  demandShift: number;
  /** Final occupancy, clamped to 0..1. */
  occ: number;
}

/** Raw (unsmoothed) occupancy for one target at one slot, with its parts. */
export function forecastOccupancy(
  target: ForecastTarget,
  slot: SlotKey,
  context: SlotContext,
  counters: Counters,
): OccupancyParts {
  const curve = isWeekend(slot) ? target.curves.weekend : target.curves.weekday;
  const base = curve[slotIndex(slot)] ?? 0;
  const contextual = base * contextMultiplier(target.exposure, context);

  let reportShift = 0;
  const n = counters.seat + counters.standing + counters.packed;
  if (n > 0) {
    const reported = (0.2 * counters.seat + 0.6 * counters.standing + 0.92 * counters.packed) / n;
    const weight = n / (n + 3);
    reportShift = weight * (reported - contextual);
  }

  const demand = counters.plans + 0.6 * counters.assigned + 0.3 * counters.views;
  const demandShift = demand / target.appCapacity;
  return {
    base,
    contextual,
    reportShift,
    demandShift,
    occ: clamp01(contextual + reportShift + demandShift),
  };
}

export function forecastSlot(
  target: ForecastTarget,
  slot: SlotKey,
  context: SlotContext,
  counters: Counters,
): SlotForecast {
  const { base, occ } = forecastOccupancy(target, slot, context, counters);
  return {
    slot,
    occ,
    level: crowdLevel(occ),
    confidence: confidenceOf(counters),
    base,
    signals: { ...counters },
  };
}

/**
 * Forecast a run of consecutive slots. The live-report part of each forecast is shown as a
 * rolling average over this slot and the previous one: raw live spikes make people overreact,
 * so we damp them. The baseline shape and committed plans are never smoothed.
 */
export function forecastSeries(
  target: ForecastTarget,
  slots: readonly SlotKey[],
  contextAt: (slot: SlotKey) => SlotContext,
  countersAt: (slot: SlotKey) => Counters,
): SlotForecast[] {
  const rows = slots.map((slot) => {
    const counters = countersAt(slot);
    return { slot, counters, parts: forecastOccupancy(target, slot, contextAt(slot), counters) };
  });
  return rows.map(({ slot, counters, parts }, i) => {
    const previous = rows[i - 1];
    const reports = counters.seat + counters.standing + counters.packed;
    const reportShift =
      previous && reports > 0
        ? (parts.reportShift + previous.parts.reportShift) / 2
        : parts.reportShift;
    const occ = clamp01(parts.contextual + reportShift + parts.demandShift);
    return {
      slot,
      occ,
      level: crowdLevel(occ),
      confidence: confidenceOf(counters),
      base: parts.base,
      signals: { ...counters },
    };
  });
}

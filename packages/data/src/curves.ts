import { inWindow, SLOTS_PER_DAY, type Curve, type Curves, type SlotWindow } from '@bheed/core';

/**
 * Seeded baseline curves. These are modelled, not measured: each is a sum of Gaussian peaks
 * placed where Mumbai's rhythms are well known (office rush, sunset at the sea face). Live rider
 * reports and plans correct them; the UI labels them "seeded baseline".
 */

export interface Peak {
  /** Hour of day in IST, e.g. 18.5 for 6:30 PM. */
  at: number;
  /** Spread in hours (standard deviation). */
  width: number;
  height: number;
}

const round3 = (x: number): number => Math.round(x * 1000) / 1000;

export function gaussianCurve(peaks: readonly Peak[], floor = 0.04): Curve {
  return Array.from({ length: SLOTS_PER_DAY }, (_, i) => {
    const hour = i / 2 + 0.25;
    const value = peaks.reduce(
      (sum, p) => sum + p.height * Math.exp(-((hour - p.at) ** 2) / (2 * p.width ** 2)),
      floor,
    );
    return round3(Math.min(1, Math.max(0, value)));
  });
}

/** Zero the curve outside opening hours. */
export function closedOutside(curve: Curve, open: SlotWindow): Curve {
  return curve.map((value, i) => (inWindow(i, open) ? value : 0));
}

const curves = (weekday: readonly Peak[], weekend: readonly Peak[], floor?: number): Curves => ({
  weekday: gaussianCurve(weekday, floor),
  weekend: gaussianCurve(weekend, floor),
});

/** Opening hours as slot windows. */
export const HOURS = {
  mall: { from: 21, to: 44 }, // 10:30 AM – 10:00 PM
  market: { from: 20, to: 42 }, // 10:00 AM – 9:00 PM
  park: { from: 15, to: 37 }, // 7:30 AM – 6:30 PM
  temple: { from: 11, to: 44 }, // 5:30 AM – 10:00 PM
  localTrains: { from: 8, to: 2 }, // 4:00 AM – 1:00 AM
  metro: { from: 11, to: 47 }, // 5:30 AM – 11:30 PM
  bus: { from: 10, to: 47 }, // 5:00 AM – 11:30 PM
  museum: { from: 20, to: 36 }, // 10:00 AM – 6:00 PM
  /** ASI sites, stepwells, forts: sunrise to sunset, 6:00 AM to 6:00 PM. */
  heritage: { from: 12, to: 36 },
  /** Palaces open as museums, 9:30 AM to 5:00 PM. */
  palace: { from: 19, to: 34 },
  /** Lakefronts like Kankaria and Sursagar stay open into the evening, 5:00 AM to 11:00 PM. */
  lake: { from: 10, to: 46 },
  /** Ahmedabad Metro runs about 6:30 AM to 10:30 PM. */
  ahmedabadMetro: { from: 13, to: 45 },
} as const satisfies Record<string, SlotWindow>;

const withHours = (c: Curves, open: SlotWindow): Curves => ({
  weekday: closedOutside(c.weekday, open),
  weekend: closedOutside(c.weekend, open),
});

/** Named shapes. Weekends are flatter for transit, with a midday and an evening hump. */
export const PROFILES = {
  /** Suburbs → city: inbound office peak ~9:15 AM. */
  transitInbound: curves(
    [
      { at: 9.25, width: 1.1, height: 0.9 },
      { at: 18.5, width: 1.3, height: 0.32 },
    ],
    [
      { at: 13, width: 2.5, height: 0.35 },
      { at: 18.5, width: 1.5, height: 0.42 },
    ],
    0.06,
  ),
  /** City → suburbs: outbound office peak ~6:30 PM. */
  transitOutbound: curves(
    [
      { at: 9.25, width: 1.1, height: 0.4 },
      { at: 18.5, width: 1.3, height: 0.92 },
    ],
    [
      { at: 13, width: 2.5, height: 0.33 },
      { at: 19, width: 1.6, height: 0.5 },
    ],
    0.06,
  ),
  /** Metro Line 1 towards the Andheri / Ghatkopar business districts. */
  metroInbound: curves(
    [
      { at: 9.5, width: 1.1, height: 0.86 },
      { at: 18.75, width: 1.3, height: 0.45 },
    ],
    [
      { at: 13, width: 2.5, height: 0.3 },
      { at: 18.5, width: 1.5, height: 0.38 },
    ],
    0.05,
  ),
  metroOutbound: curves(
    [
      { at: 9.5, width: 1.1, height: 0.45 },
      { at: 18.75, width: 1.3, height: 0.88 },
    ],
    [
      { at: 13, width: 2.5, height: 0.3 },
      { at: 18.75, width: 1.5, height: 0.45 },
    ],
    0.05,
  ),
  /** BEST buses towards the sea faces and shopping streets. */
  busLeisure: curves(
    [
      { at: 9, width: 1.2, height: 0.5 },
      { at: 18.5, width: 1.5, height: 0.68 },
    ],
    [
      { at: 11.5, width: 2, height: 0.32 },
      { at: 18, width: 1.6, height: 0.72 },
    ],
    0.05,
  ),
  busReturn: curves(
    [
      { at: 9, width: 1.2, height: 0.55 },
      { at: 20, width: 1.5, height: 0.6 },
    ],
    [
      { at: 13, width: 2.5, height: 0.3 },
      { at: 20.5, width: 1.4, height: 0.66 },
    ],
    0.05,
  ),
  /** Road congestion index: both office peaks, evening worst. */
  road: curves(
    [
      { at: 9.75, width: 1.4, height: 0.72 },
      { at: 19, width: 1.8, height: 0.8 },
    ],
    [
      { at: 13, width: 3, height: 0.38 },
      { at: 19, width: 2, height: 0.6 },
    ],
    0.12,
  ),
  /** Sea faces: small morning-walk peak ~7 AM, big weekend sunset peak ~6:30 PM. */
  seaFace: curves(
    [
      { at: 7, width: 0.9, height: 0.3 },
      { at: 19, width: 1.4, height: 0.5 },
    ],
    [
      { at: 7, width: 1, height: 0.32 },
      { at: 18.5, width: 1.2, height: 0.7 },
    ],
  ),
  mall: withHours(
    curves(
      [
        { at: 13.5, width: 1.5, height: 0.28 },
        { at: 19.5, width: 1.6, height: 0.58 },
      ],
      [
        { at: 14, width: 2, height: 0.52 },
        { at: 19, width: 1.8, height: 0.8 },
      ],
    ),
    HOURS.mall,
  ),
  park: withHours(
    curves(
      [
        { at: 7.5, width: 1.1, height: 0.5 },
        { at: 17, width: 1.4, height: 0.4 },
      ],
      [
        { at: 8, width: 1.4, height: 0.62 },
        { at: 16.5, width: 1.8, height: 0.6 },
      ],
    ),
    HOURS.park,
  ),
  market: withHours(
    curves(
      [
        { at: 12, width: 2.5, height: 0.48 },
        { at: 18.5, width: 1.8, height: 0.62 },
      ],
      [
        { at: 13, width: 3, height: 0.72 },
        { at: 18, width: 2, height: 0.62 },
      ],
    ),
    HOURS.market,
  ),
  temple: withHours(
    curves(
      [
        { at: 6.5, width: 1, height: 0.5 },
        { at: 19.5, width: 1.2, height: 0.58 },
      ],
      [
        { at: 7.5, width: 1.5, height: 0.6 },
        { at: 19, width: 1.5, height: 0.72 },
      ],
    ),
    HOURS.temple,
  ),
  /** Monuments and landmarks: tourists through the day, locals at sunset, busiest on weekends. */
  monument: curves(
    [
      { at: 11, width: 2.2, height: 0.32 },
      { at: 18.5, width: 1.4, height: 0.48 },
    ],
    [
      { at: 12, width: 2.8, height: 0.5 },
      { at: 18.25, width: 1.4, height: 0.75 },
    ],
  ),
  museum: withHours(
    curves(
      [{ at: 13, width: 2.2, height: 0.36 }],
      [
        { at: 12, width: 1.8, height: 0.58 },
        { at: 15.5, width: 1.6, height: 0.55 },
      ],
    ),
    HOURS.museum,
  ),
  /** Heritage sites: tour groups late morning, a bigger golden-hour crowd, packed on weekends. */
  heritage: withHours(
    curves(
      [
        { at: 10.5, width: 1.8, height: 0.34 },
        { at: 16.5, width: 1.3, height: 0.4 },
      ],
      [
        { at: 11, width: 2.2, height: 0.58 },
        { at: 16.5, width: 1.4, height: 0.7 },
      ],
    ),
    HOURS.heritage,
  ),
  /** Palaces: museum-like, with weekend family visits. */
  palace: withHours(
    curves(
      [{ at: 12.5, width: 2, height: 0.36 }],
      [
        { at: 11.5, width: 1.6, height: 0.6 },
        { at: 15, width: 1.5, height: 0.62 },
      ],
    ),
    HOURS.palace,
  ),
  /** Lakefronts: morning walkers, then families and food stalls after sunset. */
  lake: withHours(
    curves(
      [
        { at: 6.75, width: 0.9, height: 0.36 },
        { at: 19.25, width: 1.5, height: 0.55 },
      ],
      [
        { at: 7, width: 1, height: 0.38 },
        { at: 19, width: 1.6, height: 0.8 },
      ],
    ),
    HOURS.lake,
  ),
  /** Hills, forests and sanctuaries: early starts (safaris, treks) and a sunset point crowd. */
  nature: withHours(
    curves(
      [
        { at: 7.5, width: 1.3, height: 0.4 },
        { at: 16.5, width: 1.4, height: 0.38 },
      ],
      [
        { at: 8, width: 1.6, height: 0.62 },
        { at: 16.5, width: 1.6, height: 0.66 },
      ],
    ),
    HOURS.heritage,
  ),
  /** Campuses: lectures from mid-morning, the evening crowd of clubs, canteens and fests. */
  campus: curves(
    [
      { at: 10.5, width: 1.6, height: 0.5 },
      { at: 18, width: 2, height: 0.48 },
    ],
    [
      { at: 12.5, width: 2.5, height: 0.3 },
      { at: 19, width: 2, height: 0.45 },
    ],
  ),
  /** Stadiums only fill on match days, which the baseline cannot know: kept low and flat. */
  stadium: curves([{ at: 19, width: 2, height: 0.22 }], [{ at: 18, width: 2.5, height: 0.3 }]),
  /** Interchange stations feel both office peaks. */
  station: curves(
    [
      { at: 9.25, width: 1.2, height: 0.88 },
      { at: 18.5, width: 1.3, height: 0.9 },
    ],
    [
      { at: 13, width: 2.5, height: 0.4 },
      { at: 18.5, width: 1.6, height: 0.5 },
    ],
    0.06,
  ),
} satisfies Record<string, Curves>;

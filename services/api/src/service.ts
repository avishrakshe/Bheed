import { createHash, timingSafeEqual } from 'node:crypto';
import {
  addSlots,
  composeJourney,
  crowdLevel,
  daySlots,
  DEFAULT_MODES,
  departureSlots,
  EMPTY_COUNTERS,
  epochSeconds,
  forecastOccupancy,
  forecastSeries,
  haversineKm,
  isWeekend,
  lessCrowdedPct,
  paradoxBadge,
  planRoutes,
  slotDate,
  slotInstant,
  slotKeyAt,
  slotsBetween,
  suggestionPool,
  type Corridor,
  type Counters,
  type ForecastTarget,
  type JourneyOption,
  type ParadoxBadge,
  type Place,
  type SlotContext,
  type SlotForecast,
  type SlotKey,
  type TrafficEstimate,
} from '@bheed/core';
import {
  CITIES,
  corridorsIn,
  getCity,
  getMedia,
  getPlace,
  getTarget,
  HIDDEN_HASHTAGS,
  HIDDEN_SPOTS,
  placesIn,
  type Photo,
} from '@bheed/data';
import { contextLookup } from './context';
import { badRequest, HttpError, notFound } from './errors';
import { noReels, type ReelSource } from './instagram';
import { blendLive, LIVE_WEIGHTS, noLiveRoads, type LiveRoads } from './liveRoads';
import type { JourneyBody, PlanBody, ReportBody, ViewBody } from './schemas';
import type { Platform, Stats, Store, ViewDay } from './store/types';
import type { RoadTraffic } from './traffic';

/** Plans, reports and suggestions are only recorded this far ahead: nothing lives longer. */
export const RECORD_WINDOW_HOURS = 72;
/** Forecasts and read-only journeys reach this far ahead. */
export const FORECAST_DAYS_AHEAD = 7;
export const ORIGIN_MAX_KM = 60;
const HOUR = 3600;

export interface ServiceDeps {
  store: Store;
  traffic: RoadTraffic;
  now: () => Date;
  /** Instagram reels for the Hidden spots feed; off unless configured. */
  reels?: ReelSource;
  /** Measured road speeds and traffic tiles; off unless configured. */
  liveRoads?: LiveRoads;
  /** Secret for GET /analytics; when unset the analytics are not readable at all. */
  analyticsKey?: string;
}

/** Page views one device may send per minute; more are dropped, not counted. */
const VIEW_LIMIT_PER_MINUTE = 60;
/** Pages listed per platform in the analytics. */
const TOP_PAGES = 15;

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

export interface SlotView {
  slot: SlotKey;
  occ: number;
  level: SlotForecast['level'];
  confidence: SlotForecast['confidence'];
  base: number;
  reports: number;
  plans: number;
  badge: ParadoxBadge | null;
}

export interface OptionView {
  id: string;
  mode: JourneyOption['mode'];
  corridorId: string;
  corridorName: string;
  boardStop: string | null;
  alightStop: string | null;
  depart: SlotKey;
  arrive: SlotKey;
  totalMins: number;
  delayMins: number;
  originLegCrowd: number;
  originLevel: SlotForecast['level'];
  destinationCrowd: number;
  destinationLevel: SlotForecast['level'];
  score: number;
  reasons: JourneyOption['reasons'];
  trafficSource: JourneyOption['trafficSource'];
}

const round2 = (x: number): number => Math.round(x * 100) / 100;

function toOptionView(option: JourneyOption): OptionView {
  return {
    id: option.id,
    mode: option.mode,
    corridorId: option.corridorId,
    corridorName: option.corridorName,
    boardStop: option.boardStop,
    alightStop: option.alightStop,
    depart: option.depart,
    arrive: option.arrive,
    totalMins: Math.round(option.timing.totalMins),
    delayMins: Math.round(option.timing.totalMins - option.timing.freeFlowMins),
    originLegCrowd: round2(option.originLegCrowd),
    originLevel: crowdLevel(option.originLegCrowd),
    destinationCrowd: round2(option.destinationCrowd),
    destinationLevel: crowdLevel(option.destinationCrowd),
    score: round2(option.score),
    reasons: option.reasons,
    trafficSource: option.trafficSource,
  };
}

/** First photo of a place, small enough for lists and map cards. */
function cover(id: string): Pick<Photo, 'small' | 'large' | 'author' | 'license'> | null {
  const photo = getMedia(id)?.photos[0];
  return photo
    ? { small: photo.small, large: photo.large, author: photo.author, license: photo.license }
    : null;
}

/** Hashtag form of a name: "Rani ki Vav" -> "ranikivav". */
const hashtag = (name: string): string =>
  (name.split(',')[0] ?? name)
    .replace(/\(.*?\)/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/** Instagram hashtags for a place's state; hidden spots outside every city are all in Gujarat. */
const STATE_TAGS: Record<string, { tourism: string; gems: string }> = {
  Gujarat: { tourism: 'gujarattourism', gems: 'hiddengemsofgujarat' },
  Maharashtra: { tourism: 'maharashtratourism', gems: 'hiddengemsofmaharashtra' },
};
const stateTags = (cityId: string | null) =>
  STATE_TAGS[cityId ? (getCity(cityId)?.state ?? '') : 'Gujarat'];

export function createService({
  store,
  traffic,
  now,
  reels = noReels,
  liveRoads = noLiveRoads,
  analyticsKey,
}: ServiceDeps) {
  const currentSlot = (): SlotKey => slotKeyAt(now());
  const nowEpoch = (): number => epochSeconds(now());
  /** Counters live until a day after their slot, and never more than 72 h after being written. */
  const counterTtl = (slot: SlotKey): number =>
    Math.min(epochSeconds(slotInstant(slot)) + 24 * HOUR, nowEpoch() + RECORD_WINDOW_HOURS * HOUR);
  const markerTtl = (): number => nowEpoch() + 48 * HOUR;

  const withinRecordWindow = (slot: SlotKey): boolean => {
    const ahead = slotsBetween(currentSlot(), slot);
    return ahead >= 0 && ahead <= RECORD_WINDOW_HOURS * 2;
  };

  async function contextFor(cityId: string): Promise<(slot: SlotKey) => SlotContext> {
    return contextLookup(cityId, await store.getWeather(cityId));
  }

  /** Smoothed forecasts for consecutive slots (one extra leading slot feeds the smoothing). */
  async function series(
    target: ForecastTarget,
    slots: readonly SlotKey[],
    context: (slot: SlotKey) => SlotContext,
  ): Promise<{ forecasts: SlotForecast[]; counters: Map<SlotKey, Counters> }> {
    const first = slots[0] as SlotKey;
    const lead = addSlots(first, -1);
    const counters = await store.slotCounters(target.id, lead, slots[slots.length - 1] as SlotKey);
    const forecasts = forecastSeries(
      target,
      [lead, ...slots],
      context,
      (s) => counters.get(s) ?? EMPTY_COUNTERS,
    );
    return { forecasts: forecasts.slice(1), counters };
  }

  function badgeFor(
    place: Place,
    slot: SlotKey,
    base: number,
    dayCounters: Map<SlotKey, Counters>,
  ): ParadoxBadge | null {
    const day = slotDate(slot);
    let dayEvidence = 0;
    for (const [key, c] of dayCounters) if (slotDate(key) === day) dayEvidence += c.plans + c.views;
    return paradoxBadge({
      weekend: isWeekend(slot),
      plansForSlot: dayCounters.get(slot)?.plans ?? 0,
      typicalPlansForSlot: place.typicalPlansPeak * base,
      dayEvidence,
    });
  }

  function slotView(forecast: SlotForecast, badge: ParadoxBadge | null): SlotView {
    const { signals } = forecast;
    return {
      slot: forecast.slot,
      occ: round2(forecast.occ),
      level: forecast.level,
      confidence: forecast.confidence,
      base: round2(forecast.base),
      reports: signals.seat + signals.standing + signals.packed,
      plans: signals.plans,
      badge,
    };
  }

  async function forecastDay(id: string, date: string) {
    const target = getTarget(id);
    if (!target) throw notFound(`No place or corridor called "${id}".`);
    const offset = Math.round(
      (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${slotDate(currentSlot())}T00:00:00Z`)) /
        86_400_000,
    );
    if (offset < -1 || offset > FORECAST_DAYS_AHEAD) {
      throw badRequest(
        'date_out_of_range',
        `Forecasts cover yesterday to ${FORECAST_DAYS_AHEAD} days ahead.`,
      );
    }
    const slots = daySlots(date);
    const { forecasts, counters } = await series(target, slots, await contextFor(target.cityId));
    const place = getPlace(id);
    return {
      id: target.id,
      name: target.name,
      date,
      basis: [...counters.values()].some((c) => c.seat + c.standing + c.packed + c.plans > 0)
        ? 'live_signals'
        : 'seeded_baseline',
      slots: forecasts.map((f) =>
        slotView(f, place ? badgeFor(place, f.slot, f.base, counters) : null),
      ),
    };
  }

  async function journey(body: JourneyBody) {
    const city = getCity(body.cityId);
    if (!city || city.status === 'coming_soon')
      throw notFound(`Bheed is not live in "${body.cityId}" yet.`);
    const destination = getPlace(body.destinationId);
    if (!destination || destination.cityId !== city.id) {
      throw notFound(`No destination "${body.destinationId}" in ${city.name}.`);
    }
    if (haversineKm(body.origin, city) > ORIGIN_MAX_KM) {
      throw badRequest('origin_out_of_city', `Your starting point is outside ${city.name}.`);
    }
    const current = currentSlot();
    const ahead = slotsBetween(current, body.desired);
    if (ahead < -1) throw badRequest('desired_in_past', 'That time has already passed.');
    if (ahead > FORECAST_DAYS_AHEAD * 48) {
      throw badRequest(
        'desired_too_far',
        `Journeys can be planned up to ${FORECAST_DAYS_AHEAD} days ahead.`,
      );
    }
    const desired = ahead < 0 ? current : body.desired;

    const modes = body.modes ?? DEFAULT_MODES;
    const plan = planRoutes(body.origin, destination, corridorsIn(city.id), modes);
    const departures = departureSlots(desired, current, body.flexMins);
    const first = departures[0] as SlotKey;
    const span = slotsBetween(first, departures[departures.length - 1] as SlotKey) + 8; // + 4 h of travel
    const slots = Array.from({ length: span + 1 }, (_, i) => addSlots(first, i));
    const [context, readings] = await Promise.all([
      contextFor(city.id),
      liveRoads.read(city.id, corridorsIn(city.id)),
    ]);

    const targets = new Map<string, ForecastTarget>([[destination.id, destination]]);
    for (const route of plan.routes) targets.set(route.corridor.id, route.corridor);
    if (plan.roadCorridor) targets.set(plan.roadCorridor.id, plan.roadCorridor);

    const occ = new Map<string, Map<SlotKey, number>>();
    await Promise.all(
      [...targets.values()].map(async (target) => {
        const { forecasts } = await series(target, slots, context);
        const values = blendLive(
          forecasts.map((f) => f.occ),
          readings?.roads[target.id],
          slotsBetween(current, first),
        );
        occ.set(target.id, new Map(forecasts.map((f, i) => [f.slot, values[i] ?? f.occ])));
      }),
    );
    const occAt = (id: string, slot: SlotKey): number =>
      occ.get(id)?.get(slot) ??
      forecastOccupancy(targets.get(id) as ForecastTarget, slot, context(slot), EMPTY_COUNTERS).occ;

    const roadEstimates = new Map<SlotKey, TrafficEstimate>();
    if (
      traffic.source === 'live' &&
      plan.routes.some((r) => r.mode === 'road' || r.mode === 'car')
    ) {
      await Promise.all(
        departures.map(async (slot) => {
          const estimate = await traffic.estimate(body.origin, destination.id, destination, slot);
          if (estimate) roadEstimates.set(slot, estimate);
        }),
      );
    }

    const result = composeJourney({
      destination,
      plan,
      desired,
      earliest: current,
      flexMins: body.flexMins,
      seed: `${body.deviceId}|${desired}`,
      occAt,
      contextAt: context,
      roadEstimate: (slot) => roadEstimates.get(slot),
    });

    // Keep one person's advice stable, and feed fresh suggestions back into the forecast.
    let suggestion = result.suggestion as JourneyOption | null;
    const recorded = suggestion !== null && withinRecordWindow(desired);
    if (suggestion && recorded) {
      const claim = await store.claim(
        body.deviceId,
        `A#${destination.id}#${desired}`,
        suggestion.id,
        markerTtl(),
      );
      if (claim.fresh) {
        await Promise.all([
          store.addCounters(
            destination.id,
            suggestion.arrive,
            { assigned: 1 },
            counterTtl(suggestion.arrive),
          ),
          store.addCounters(
            suggestion.corridorId,
            suggestion.depart,
            { assigned: 1 },
            counterTtl(suggestion.depart),
          ),
          store.addCounters(destination.id, desired, { views: 1 }, counterTtl(desired)),
          store.addStats({ journeys: 1 }),
        ]);
      } else {
        // The earlier pick, unless it has since become one we would no longer suggest
        // (packed, or well behind the best option): then this person gets the fresh pick.
        suggestion = suggestionPool(result.options).find((o) => o.id === claim.value) ?? suggestion;
      }
    }

    const destinationSlots = daySlots(slotDate(result.baseline?.arrive ?? desired));
    const day = await series(destination, destinationSlots, context);
    const destinationAt = (slot: SlotKey | undefined): SlotView | null => {
      const forecast = slot ? day.forecasts.find((f) => f.slot === slot) : undefined;
      return forecast
        ? slotView(forecast, badgeFor(destination, slot as SlotKey, forecast.base, day.counters))
        : null;
    };
    const atDesired = destinationAt(result.baseline?.arrive);
    const desiredContext = context(desired);
    return {
      query: {
        cityId: city.id,
        destinationId: destination.id,
        desired,
        flexMins: body.flexMins,
        modes: [...modes],
      },
      /** Straight-line distance, so the app can explain why walking was not offered. */
      distanceKm: Math.round(haversineKm(body.origin, destination) * 10) / 10,
      weather: {
        rainMmPerHour: Math.round(desiredContext.rainMmPerHour * 10) / 10,
        holiday: desiredContext.holiday,
      },
      destination: {
        id: destination.id,
        name: destination.name,
        kind: destination.kind,
        atDesired,
        onArrival: destinationAt(suggestion?.arrive) ?? atDesired,
        badge: atDesired?.badge ?? null,
      },
      modes: result.byMode.map(toOptionView),
      options: result.options.slice(0, 12).map(toOptionView),
      suggestion: suggestion ? toOptionView(suggestion) : null,
      baseline: result.baseline ? toOptionView(result.baseline) : null,
      lessCrowdedPct: lessCrowdedPct(suggestion, result.baseline),
      traffic: traffic.source,
      /** When this trip's road was last measured, if it leaves soon enough for that to count. */
      roadsMeasuredAt:
        readings &&
        slotsBetween(current, desired) < LIVE_WEIGHTS.length &&
        [...targets.keys()].some((id) => readings.roads[id])
          ? readings.at
          : null,
      recorded,
    };
  }

  async function report(body: ReportBody) {
    const target = getTarget(body.id);
    if (!target) throw notFound(`No place or corridor called "${body.id}".`);
    const slot = currentSlot();
    const claim = await store.claim(
      body.deviceId,
      `R#${target.id}#${slot}`,
      body.level,
      markerTtl(),
    );
    if (!claim.fresh)
      throw new HttpError(
        409,
        'already_reported',
        'You already reported this half hour. Thank you!',
      );
    await Promise.all([
      store.addCounters(target.id, slot, { [body.level]: 1 }, counterTtl(slot)),
      store.addStats({ reports: 1 }),
    ]);
    const { forecasts } = await series(target, [slot], await contextFor(target.cityId));
    return { slot, forecast: slotView(forecasts[0] as SlotForecast, null) };
  }

  async function planTrip(body: PlanBody) {
    const target = getTarget(body.id);
    if (!target) throw notFound(`No place or corridor called "${body.id}".`);
    if (!withinRecordWindow(body.slot)) {
      throw badRequest(
        'slot_out_of_range',
        `Plans can be made for the next ${RECORD_WINDOW_HOURS} hours.`,
      );
    }
    const claim = await store.claim(body.deviceId, `P#${target.id}#${body.slot}`, '1', markerTtl());
    if (!claim.fresh) throw new HttpError(409, 'already_planned', 'You are already going then.');
    await Promise.all([
      store.addCounters(target.id, body.slot, { plans: 1 }, counterTtl(body.slot)),
      store.addStats({ plans: 1 }),
    ]);
    const { forecasts } = await series(target, [body.slot], await contextFor(target.cityId));
    return { slot: body.slot, forecast: slotView(forecasts[0] as SlotForecast, null) };
  }

  /**
   * The live crowd map: every place and line in a city with its forecast for the next `hours`,
   * corrected by live reports and plans, plus rain per slot. Both directions of a line are drawn
   * once, with the busier direction's crowd.
   */
  async function cityMap(cityId: string, hours: number) {
    const city = getCity(cityId);
    if (!city || city.status === 'coming_soon')
      throw notFound(`Bheed is not live in "${cityId}" yet.`);
    const first = currentSlot();
    const slots = Array.from({ length: hours * 2 }, (_, i) => addSlots(first, i));
    const lead = addSlots(first, -1);
    const places = placesIn(city.id);
    const corridors = corridorsIn(city.id);
    const counters = await store.slotCountersMany(
      [...places, ...corridors].map((t) => t.id),
      lead,
      slots[slots.length - 1] as SlotKey,
    );
    const [context, readings] = await Promise.all([
      contextFor(city.id),
      liveRoads.read(city.id, corridors),
    ]);
    const occOf = (target: ForecastTarget): number[] =>
      forecastSeries(
        target,
        [lead, ...slots],
        context,
        (slot) => counters.get(target.id)?.get(slot) ?? EMPTY_COUNTERS,
      )
        .slice(1)
        .map((f) => round2(f.occ));
    const signals = (id: string): number => {
      let n = 0;
      for (const c of counters.get(id)?.values() ?? [])
        n += c.seat + c.standing + c.packed + c.plans;
      return n;
    };

    const lines = new Map<
      string,
      {
        id: string;
        name: string;
        mode: Corridor['mode'];
        stops: { name: string; lat: number; lng: number }[];
        occ: number[];
        signals: number;
        /** The speed measured on this road just now, when there is one. */
        live: { speedKmh: number; freeFlowKmh: number; closed: boolean } | null;
      }
    >();
    for (const corridor of corridors) {
      const key = `${corridor.mode}:${corridor.stops
        .map((s) => s.name)
        .sort()
        .join('|')}`;
      const reading = readings?.roads[corridor.id];
      const occ = blendLive(occOf(corridor), reading).map(round2);
      const existing = lines.get(key);
      if (existing) {
        existing.occ = existing.occ.map((v, i) => Math.max(v, occ[i] ?? 0));
        existing.signals += signals(corridor.id);
        continue;
      }
      const [prefix, rest] = corridor.name.split(': ');
      lines.set(key, {
        id: corridor.id,
        name: corridor.mode === 'bus' && rest ? `${prefix}: ${rest}` : (prefix ?? corridor.name),
        mode: corridor.mode,
        stops: corridor.stops.map(({ name, lat, lng }) => ({ name, lat, lng })),
        occ,
        signals: signals(corridor.id),
        live: reading ?? null,
      });
    }

    return {
      cityId: city.id,
      center: { lat: city.lat, lng: city.lng },
      slots,
      rain: slots.map((slot) => Math.round(context(slot).rainMmPerHour * 10) / 10),
      places: places.map((p) => ({
        id: p.id,
        name: p.name,
        kind: p.kind,
        lat: p.lat,
        lng: p.lng,
        open: p.open ?? null,
        occ: occOf(p),
        signals: signals(p.id),
        hidden: getMedia(p.id)?.hidden ?? false,
        photo: cover(p.id),
      })),
      lines: [...lines.values()],
      /** Where the road colours come from: speeds measured just now, or the usual pattern. */
      traffic: {
        source: readings ? ('live' as const) : ('typical' as const),
        updatedAt: readings?.at ?? null,
        tiles: liveRoads.tiles,
      },
    };
  }

  /** Everything about one place: photos with credits, history, where it is, opening hours. */
  function placeDetail(id: string) {
    const place = getPlace(id);
    const media = getMedia(id);
    if (!place && !media) throw notFound(`No place called "${id}".`);
    const cityId = place?.cityId ?? media?.cityId ?? null;
    return {
      id,
      name: place?.name ?? (media as NonNullable<typeof media>).name,
      nameGu: media?.nameGu ?? null,
      kind: place?.kind ?? (media as NonNullable<typeof media>).kind,
      cityId,
      cityName: cityId ? (getCity(cityId)?.name ?? null) : null,
      lat: place?.lat ?? (media as NonNullable<typeof media>).lat,
      lng: place?.lng ?? (media as NonNullable<typeof media>).lng,
      open: place?.open ?? null,
      /** Only places inside a city have a crowd forecast and can be planned to. */
      forecast: Boolean(place),
      hidden: media?.hidden ?? false,
      description: media?.description ?? null,
      summary: media?.summary ?? null,
      wikipedia: media?.wikipedia ?? null,
      tags: [hashtag(place?.name ?? media?.name ?? id), stateTags(cityId)?.tourism].filter(
        (tag): tag is string => Boolean(tag),
      ),
      photos: media?.photos ?? [],
    };
  }

  /** Hidden gems with photos: a city's own first, then the rest, nearest to that city first. */
  function hiddenSpots(cityId: string | undefined) {
    const city = cityId ? getCity(cityId) : undefined;
    if (cityId && !city) throw notFound(`No city called "${cityId}".`);
    const spots = HIDDEN_SPOTS.map((s) => ({
      id: s.id,
      name: s.name,
      nameGu: s.nameGu,
      kind: s.kind,
      cityId: s.cityId,
      cityName: s.cityId ? (getCity(s.cityId)?.name ?? null) : null,
      lat: s.lat,
      lng: s.lng,
      forecast: s.cityId !== null && getPlace(s.id) !== undefined,
      description: s.description,
      summary: s.summary,
      wikipedia: s.wikipedia,
      tags: [hashtag(s.name), stateTags(s.cityId)?.gems].filter((tag): tag is string =>
        Boolean(tag),
      ),
      photos: s.photos.slice(0, 4),
      /** From the centre of the chosen city, in a straight line. */
      distanceKm: city ? Math.round(haversineKm(city, s)) : null,
    }));
    const here = cityId ? spots.filter((s) => s.cityId === cityId) : [];
    const rest = spots
      .filter((s) => !cityId || s.cityId !== cityId)
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    return { cityId: cityId ?? null, spots: [...here, ...rest], hashtags: HIDDEN_HASHTAGS };
  }

  async function instagram(tag: string) {
    if (!HIDDEN_HASHTAGS.includes(tag)) {
      throw badRequest('unknown_tag', `Reels are available for: ${HIDDEN_HASHTAGS.join(', ')}.`);
    }
    return { tag, configured: reels.configured, reels: await reels.reels(tag) };
  }

  /** Rate limit per device per minute. */
  async function checkRate(deviceId: string, limit: number): Promise<void> {
    const minute = now().toISOString().slice(0, 16);
    if ((await store.hit(deviceId, minute, nowEpoch() + 120)) > limit) {
      throw new HttpError(429, 'rate_limited', 'Too many requests. Try again in a minute.');
    }
  }

  /**
   * One page view from the website or the Android app. A device counts as a visitor once per
   * platform per IST day (its marker expires after 48 h); nothing else about it is kept.
   */
  async function view(body: ViewBody): Promise<{ recorded: boolean }> {
    const minute = now().toISOString().slice(0, 16);
    if ((await store.hit(body.deviceId, `V${minute}`, nowEpoch() + 120)) > VIEW_LIMIT_PER_MINUTE) {
      return { recorded: false };
    }
    const date = slotDate(currentSlot());
    const { fresh } = await store.claim(
      body.deviceId,
      `V#${body.platform}#${date}`,
      '1',
      nowEpoch() + 48 * HOUR,
    );
    await store.addView(body.platform, date, body.page, fresh ? 1 : 0);
    return { recorded: true };
  }

  function summarize(platform: Platform, dates: string[], rows: ViewDay[]) {
    const byDate = new Map(rows.map((r) => [r.date, r]));
    const daily = dates.map((date) => {
      const row = byDate.get(date);
      return { date, views: row?.views ?? 0, visitors: row?.visitors ?? 0 };
    });
    const pages = new Map<string, number>();
    for (const row of rows) {
      for (const [page, views] of Object.entries(row.pages)) {
        pages.set(page, (pages.get(page) ?? 0) + views);
      }
    }
    const last = daily[daily.length - 1] ?? { views: 0, visitors: 0 };
    const week = daily.slice(-7);
    return {
      platform,
      today: { views: last.views, visitors: last.visitors },
      last7: {
        views: week.reduce((n, d) => n + d.views, 0),
        visitors: week.reduce((n, d) => n + d.visitors, 0),
      },
      total: {
        views: daily.reduce((n, d) => n + d.views, 0),
        visitors: daily.reduce((n, d) => n + d.visitors, 0),
      },
      daily,
      pages: [...pages.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, TOP_PAGES)
        .map(([page, views]) => ({ page, views })),
    };
  }

  /** Website and Android app page views, side by side but never added together. */
  async function analytics(key: string, days: number) {
    if (!analyticsKey || !timingSafeEqual(digest(key), digest(analyticsKey))) {
      throw new HttpError(403, 'forbidden', 'That analytics key is not right.');
    }
    const today = currentSlot().slice(0, 10);
    const dates = Array.from({ length: days }, (_, i) =>
      slotDate(addSlots(`${today}T00:00`, (i - days + 1) * 48)),
    );
    const from = dates[0] as string;
    const [web, app] = await Promise.all([
      store.viewDays('web', from, today),
      store.viewDays('app', from, today),
    ]);
    return {
      from,
      to: today,
      days,
      web: summarize('web', dates, web),
      app: summarize('app', dates, app),
    };
  }

  return {
    view,
    analytics,
    cities: () => ({
      cities: CITIES.map(({ id, name, state, status, modes, lat, lng }) => ({
        id,
        name,
        state,
        status,
        modes,
        lat,
        lng,
      })),
    }),
    places(cityId: string) {
      const city = getCity(cityId);
      if (!city) throw notFound(`No city called "${cityId}".`);
      return {
        cityId,
        places: placesIn(cityId).map(({ id, name, kind, lat, lng, open }) => ({
          id,
          name,
          nameGu: getMedia(id)?.nameGu ?? null,
          kind,
          lat,
          lng,
          open: open ?? null,
          hidden: getMedia(id)?.hidden ?? false,
          popularity: getMedia(id)?.popularity ?? 0,
          photo: cover(id),
        })),
        corridors: corridorsIn(cityId).map(({ id, name, mode, stops, peakTags }) => ({
          id,
          name,
          mode,
          stops,
          peakTags,
        })),
      };
    },
    forecastDay,
    cityMap,
    placeDetail,
    hiddenSpots,
    instagram,
    journey,
    report,
    plan: planTrip,
    stats: (): Promise<Stats> => store.getStats(),
    checkRate,
  };
}

export type Service = ReturnType<typeof createService>;

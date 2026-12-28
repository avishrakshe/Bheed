'use client';

import { haversineKm } from '@bheed/core';
import { motion } from 'framer-motion';
import { ArrowRight, Check, LocateFixed, MapPin } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import type { CitiesResponse, PlacesResponse } from '@/lib/api';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { availableModes, modeAvailable, TRAVEL_CHOICES } from '@/lib/modes';
import { TIME_OPTIONS, type WhenMode } from '@/lib/when';
import styles from './app.module.css';
import { ModeIcon } from './icons';
import { reveal, revealAt, spring } from './motion';
import type { SearchState, StopOption } from './types';

type CityRow = CitiesResponse['cities'][number];

const WHEN: { id: WhenMode; key: MessageKey }[] = [
  { id: 'now', key: 'when.now' },
  { id: 'today', key: 'when.today' },
  { id: 'tomorrow', key: 'when.tomorrow' },
  { id: 'weekend', key: 'when.weekend' },
];

const FLEX_STEPS = [30, 60, 90, 120];

/** Unique stops across a city's corridors, for the "From" picker. */
export function stopsOf(places: PlacesResponse): StopOption[] {
  const byName = new Map<string, StopOption>();
  for (const corridor of places.corridors) {
    for (const stop of corridor.stops) if (!byName.has(stop.name)) byName.set(stop.name, stop);
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

const locate = (): Promise<GeolocationPosition> =>
  new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 10_000,
      maximumAge: 300_000,
    }),
  );

export function SearchForm({
  cities,
  places,
  value,
  onChange,
  onSubmit,
  busy,
}: {
  cities: CityRow[];
  places: PlacesResponse;
  value: SearchState;
  onChange: (next: SearchState) => void;
  onSubmit: () => void;
  busy: boolean;
}) {
  const { t } = useI18n();
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const stops = useMemo(() => stopsOf(places), [places]);
  const city = cities.find((c) => c.id === value.cityId);
  const set = (patch: Partial<SearchState>) => onChange({ ...value, ...patch });

  async function locateMe() {
    setGeoMessage(null);
    if (!('geolocation' in navigator)) {
      setGeoMessage(t('search.locationDenied'));
      return;
    }
    setLocating(true);
    try {
      const { coords } = await locate();
      const point = { lat: coords.latitude, lng: coords.longitude };
      if (city && haversineKm(point, city) > 60) {
        setGeoMessage(t('search.originFar', { city: city.name }));
        return;
      }
      set({ origin: { kind: 'current', point } });
    } catch {
      setGeoMessage(t('search.locationDenied'));
    } finally {
      setLocating(false);
    }
  }

  const originReady = value.origin.kind === 'stop' || value.origin.point !== null;
  const chosenModes = availableModes(value.modes, city?.modes ?? []);
  const canSubmit = originReady && value.destinationId !== '' && chosenModes.length > 0 && !busy;
  const choices = TRAVEL_CHOICES.filter((mode) => modeAvailable(mode, city?.modes ?? []));
  const flexIndex = Math.max(0, FLEX_STEPS.indexOf(value.flexMins));

  function submit(event: FormEvent) {
    event.preventDefault();
    if (canSubmit) onSubmit();
  }

  return (
    <form className={styles.form} onSubmit={submit} aria-describedby="search-help">
      <motion.div
        className={styles.intro}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <h1 className={styles.screenTitle}>{t('search.title')}</h1>
        <p className={styles.subtitle}>{t('search.subtitle')}</p>
      </motion.div>

      {/* From and To, joined like a route: a ring for the start, a pin for the end. */}
      <motion.div className={styles.routeCard} {...reveal}>
        <div className={styles.routeRow}>
          <span className={styles.routeStart} aria-hidden="true" />
          <div className={styles.routeField}>
            <label htmlFor="from">{t('search.from')}</label>
            <select
              id="from"
              value={value.origin.kind === 'stop' ? value.origin.name : '__current'}
              onChange={(e) => {
                if (e.target.value === '__current') {
                  set({ origin: { kind: 'current', point: null } });
                  void locateMe();
                  return;
                }
                const stop = stops.find((s) => s.name === e.target.value);
                if (stop)
                  set({
                    origin: {
                      kind: 'stop',
                      name: stop.name,
                      point: { lat: stop.lat, lng: stop.lng },
                    },
                  });
              }}
            >
              <option value="__current">{t('search.fromCurrent')}</option>
              <optgroup label={t('search.fromPick')}>
                {stops.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
          {value.origin.kind === 'current' && value.origin.point === null ? (
            <button
              type="button"
              className={styles.routeLocate}
              onClick={locateMe}
              disabled={locating}
              aria-label={locating ? t('search.locating') : t('search.locateMe')}
              title={t('search.locateMe')}
            >
              <LocateFixed
                size={19}
                strokeWidth={1.9}
                className={locating ? styles.spin : undefined}
              />
            </button>
          ) : (
            <span className={styles.routeOk} aria-hidden="true">
              <Check size={16} strokeWidth={2.4} />
            </span>
          )}
        </div>
        <div className={styles.routeDivider} aria-hidden="true" />
        <div className={styles.routeRow}>
          <span className={styles.routeEnd} aria-hidden="true">
            <MapPin size={16} strokeWidth={2.2} />
          </span>
          <div className={styles.routeField}>
            <label htmlFor="to">{t('search.to')}</label>
            <select
              id="to"
              value={value.destinationId}
              onChange={(e) => set({ destinationId: e.target.value })}
              required
            >
              <option value="" disabled>
                {t('search.toPlaceholder')}
              </option>
              {places.places
                .filter((p) => p.kind !== 'station')
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </div>
        </div>
        {geoMessage ? (
          <p className={styles.warn} role="status">
            {geoMessage}
          </p>
        ) : null}
      </motion.div>

      <motion.fieldset className={styles.block} {...reveal}>
        <legend className="visually-hidden">{t('search.travel')}</legend>
        <div className={styles.blockHead} aria-hidden="true">
          <p className={styles.blockTitle}>{t('search.travel')}</p>
          <p className={styles.hint}>{t('search.travelHint')}</p>
        </div>
        {/* Only what this city has: no greyed-out choices to read past. Equal tiles, two lines
            of label at most, so long names (and Gujarati) never push a tile out of shape. */}
        <div className={styles.travel}>
          {choices.map((mode, i) => {
            const on = value.modes.includes(mode);
            return (
              <motion.button
                key={mode}
                type="button"
                className={`${styles.travelTile} ${on ? styles.travelOn : ''}`}
                aria-pressed={on}
                whileTap={{ scale: 0.94 }}
                onClick={() =>
                  set({
                    modes: on ? value.modes.filter((m) => m !== mode) : [...value.modes, mode],
                  })
                }
                {...revealAt(i)}
              >
                <span className={styles.travelCheck} aria-hidden="true">
                  <Check size={11} strokeWidth={3} />
                </span>
                <ModeIcon mode={mode} size={24} />
                <span className={styles.travelLabel}>{t(`mode.${mode}`)}</span>
              </motion.button>
            );
          })}
        </div>
        {chosenModes.length === 0 ? (
          <p className={styles.warn} role="status">
            {t('search.travelNone')}
          </p>
        ) : null}
      </motion.fieldset>

      <motion.div className={styles.block} {...reveal}>
        <fieldset className={styles.field}>
          <legend>{t('search.when')}</legend>
          <div className={`${styles.segmented} ${styles.segFour}`}>
            {WHEN.map((w) => (
              <label key={w.id} className={value.when === w.id ? styles.segOn : undefined}>
                <input
                  type="radio"
                  name="when"
                  value={w.id}
                  checked={value.when === w.id}
                  onChange={() => set({ when: w.id })}
                />
                {value.when === w.id ? (
                  <motion.span layoutId="when-on" className={styles.segPill} transition={spring} />
                ) : null}
                <span>{t(w.key)}</span>
              </label>
            ))}
          </div>
          {value.when !== 'now' ? (
            <div className={styles.row}>
              <label htmlFor="time" className={styles.inlineLabel}>
                {t('when.time')}
              </label>
              <select id="time" value={value.time} onChange={(e) => set({ time: e.target.value })}>
                {TIME_OPTIONS.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </fieldset>

        <div className={styles.field}>
          <label htmlFor="flex" className={styles.flexLabel}>
            {t('search.flex')}
            <b>{t('search.flexValue', { mins: value.flexMins })}</b>
          </label>
          <input
            id="flex"
            type="range"
            min={0}
            max={FLEX_STEPS.length - 1}
            step={1}
            value={flexIndex}
            style={
              { '--fill': `${(flexIndex / (FLEX_STEPS.length - 1)) * 100}%` } as React.CSSProperties
            }
            aria-valuetext={t('search.flexValue', { mins: value.flexMins })}
            onChange={(e) => set({ flexMins: FLEX_STEPS[Number(e.target.value)] ?? 60 })}
          />
          <div className={styles.scale} aria-hidden="true">
            {FLEX_STEPS.map((m, i) => (
              <span key={m} className={i === flexIndex ? styles.scaleOn : undefined}>
                ±{m}
              </span>
            ))}
          </div>
        </div>
      </motion.div>

      <p id="search-help" className="visually-hidden">
        {t('result.why')}
      </p>
      <motion.button
        type="submit"
        className={`btn btn-primary ${styles.submit}`}
        disabled={!canSubmit}
        whileTap={{ scale: 0.97 }}
      >
        {busy ? t('state.loading') : t('search.submit')}
        <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
      </motion.button>
    </form>
  );
}

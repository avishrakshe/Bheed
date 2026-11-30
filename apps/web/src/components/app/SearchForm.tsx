'use client';

import { haversineKm } from '@bheed/core';
import { useMemo, useState, type FormEvent } from 'react';
import type { CitiesResponse, PlacesResponse } from '@/lib/api';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { availableModes, MODE_ICON, modeAvailable, TRAVEL_CHOICES } from '@/lib/modes';
import { TIME_OPTIONS, type WhenMode } from '@/lib/when';
import styles from './app.module.css';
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

function groupByState(cities: CityRow[]): [string, CityRow[]][] {
  const groups = new Map<string, CityRow[]>();
  for (const city of cities) groups.set(city.state, [...(groups.get(city.state) ?? []), city]);
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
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

  async function detectCity() {
    setGeoMessage(null);
    setLocating(true);
    try {
      const { coords } = await locate();
      const point = { lat: coords.latitude, lng: coords.longitude };
      const nearest = cities
        .filter((c) => c.status !== 'coming_soon')
        .map((c) => ({ c, km: haversineKm(point, c) }))
        .sort((a, b) => a.km - b.km)[0];
      if (nearest && nearest.km < 80)
        onChange({
          ...value,
          cityId: nearest.c.id,
          destinationId: '',
          origin: { kind: 'current', point },
        });
      else setGeoMessage(t('search.originFar', { city: city?.name ?? '' }));
    } catch {
      setGeoMessage(t('search.locationDenied'));
    } finally {
      setLocating(false);
    }
  }

  const originReady = value.origin.kind === 'stop' || value.origin.point !== null;
  const chosenModes = availableModes(value.modes, city?.modes ?? []);
  const canSubmit = originReady && value.destinationId !== '' && chosenModes.length > 0 && !busy;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (canSubmit) onSubmit();
  }

  return (
    <form className={styles.form} onSubmit={submit} aria-describedby="search-help">
      <div className={styles.intro}>
        <h1 className={styles.screenTitle}>{t('search.title')}</h1>
        <p className={styles.subtitle}>{t('search.subtitle')}</p>
      </div>

      <div className={styles.field}>
        <label htmlFor="city">{t('search.city')}</label>
        <div className={styles.row}>
          <select
            id="city"
            value={value.cityId}
            onChange={(e) =>
              onChange({
                ...value,
                cityId: e.target.value,
                destinationId: '',
                origin: { kind: 'current', point: null },
              })
            }
          >
            {groupByState(cities).map(([state, rows]) => (
              <optgroup key={state} label={state}>
                {rows.map((c) => (
                  <option key={c.id} value={c.id} disabled={c.status === 'coming_soon'}>
                    {c.name}
                    {c.status === 'coming_soon' ? ` (${t('city.soon')})` : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <button type="button" className="btn" onClick={detectCity} disabled={locating}>
            {t('search.cityDetect')}
          </button>
        </div>
        {city ? (
          <p className={styles.hint}>
            {city.status === 'live' ? t('city.live') : t('city.starter')}
          </p>
        ) : null}
      </div>

      <div className={styles.field}>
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
                origin: { kind: 'stop', name: stop.name, point: { lat: stop.lat, lng: stop.lng } },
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
        {value.origin.kind === 'current' && value.origin.point === null ? (
          <button
            type="button"
            className={`btn btn-quiet ${styles.inlineBtn}`}
            onClick={locateMe}
            disabled={locating}
          >
            {locating ? t('search.locating') : t('search.fromCurrent')}
          </button>
        ) : null}
        {geoMessage ? (
          <p className={styles.warn} role="status">
            {geoMessage}
          </p>
        ) : null}
      </div>

      <div className={styles.field}>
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
          {places.places.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <fieldset className={styles.field}>
        <legend>{t('search.travel')}</legend>
        <p className={styles.hint}>{t('search.travelHint')}</p>
        <div className={styles.travel}>
          {TRAVEL_CHOICES.map((mode) => {
            const available = modeAvailable(mode, city?.modes ?? []);
            const on = available && value.modes.includes(mode);
            return (
              <button
                key={mode}
                type="button"
                className={on ? styles.travelOn : undefined}
                aria-pressed={on}
                disabled={!available}
                title={available ? undefined : t('search.travelUnavailable')}
                onClick={() =>
                  set({
                    modes: on ? value.modes.filter((m) => m !== mode) : [...value.modes, mode],
                  })
                }
              >
                <span aria-hidden="true" className={styles.travelIcon}>
                  {MODE_ICON[mode]}
                </span>
                {t(`mode.${mode}`)}
              </button>
            );
          })}
        </div>
        {chosenModes.length === 0 ? (
          <p className={styles.warn} role="status">
            {t('search.travelNone')}
          </p>
        ) : null}
      </fieldset>

      <fieldset className={styles.field}>
        <legend>{t('search.when')}</legend>
        <div className={styles.segmented}>
          {WHEN.map((w) => (
            <label key={w.id} className={value.when === w.id ? styles.segOn : undefined}>
              <input
                type="radio"
                name="when"
                value={w.id}
                checked={value.when === w.id}
                onChange={() => set({ when: w.id })}
              />
              {t(w.key)}
            </label>
          ))}
        </div>
        {value.when !== 'now' ? (
          <div className={styles.row}>
            <label htmlFor="time" className={styles.inlineLabel}>
              {t('when.time')}
            </label>
            <select
              id="time"
              value={value.time}
              onChange={(e) => set({ time: e.target.value })}
              className="mono"
            >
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
        <label htmlFor="flex">
          {t('search.flex')}{' '}
          <span className="mono">{t('search.flexValue', { mins: value.flexMins })}</span>
        </label>
        <input
          id="flex"
          type="range"
          min={0}
          max={FLEX_STEPS.length - 1}
          step={1}
          value={FLEX_STEPS.indexOf(value.flexMins)}
          aria-valuetext={t('search.flexValue', { mins: value.flexMins })}
          onChange={(e) => set({ flexMins: FLEX_STEPS[Number(e.target.value)] ?? 60 })}
        />
        <div className={`${styles.scale} mono`} aria-hidden="true">
          {FLEX_STEPS.map((m) => (
            <span key={m}>±{m}</span>
          ))}
        </div>
      </div>

      <p id="search-help" className="visually-hidden">
        {t('result.why')}
      </p>
      <button type="submit" className={`btn btn-red ${styles.submit}`} disabled={!canSubmit}>
        {busy ? t('state.loading') : t('search.submit')}
      </button>
    </form>
  );
}

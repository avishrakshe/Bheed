'use client';

import { crowdLevel, inWindow, slotDate, slotIndex, type CrowdLevel } from '@bheed/core';
import type * as MapLibreModule from 'maplibre-gl';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CrowdChip } from '@/components/ui/CrowdChip';
import { ErrorState, Loading } from '@/components/ui/States';
import { api, type MapResponse } from '@/lib/api';
import { dateLabel, pct, timeLabel } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import styles from './app.module.css';

/** Free vector tiles, no key needed. Positron is light and quiet, so the crowd colours lead. */
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const REFRESH_MS = 60_000;
/**
 * MapLibre is served as static files (scripts/copy-map-worker.mjs) and imported natively at
 * runtime, not bundled: bundled, it cannot find its web worker and the map stays blank.
 */
const MAPLIBRE_URL = '/maplibre/maplibre-gl.js';
const WORKER_URL = '/maplibre/maplibre-gl-worker.js';
type MapLibre = typeof MapLibreModule;
let maplibrePromise: Promise<MapLibre> | null = null;

function loadMapLibre(): Promise<MapLibre> {
  maplibrePromise ??= (import(/* webpackIgnore: true */ MAPLIBRE_URL) as Promise<MapLibre>).then(
    (lib) => {
      lib.setWorkerUrl(WORKER_URL);
      return lib;
    },
  );
  // A failed load (offline) can be retried next time the map opens.
  maplibrePromise.catch(() => {
    maplibrePromise = null;
  });
  return maplibrePromise;
}

/** The crowd scale as literal colours (MapLibre cannot read CSS variables). */
const HEX: Record<CrowdLevel, string> = {
  seats_likely: '#3e7b5a',
  standing_room: '#f2b705',
  packed: '#e9835b',
  avoid: '#a3241b',
};
const CLOSED = '#a39d92';

type MapPlace = MapResponse['places'][number];

const isOpen = (place: MapPlace, slot: string): boolean =>
  !place.open || inWindow(slotIndex(slot), place.open);

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/** GeoJSON for one moment: places, lines, and heat points weighted by crowd. */
function layersAt(data: MapResponse, i: number) {
  const slot = data.slots[i] ?? data.slots[0] ?? '';
  const places = data.places.map((p) => {
    const occ = p.occ[i] ?? 0;
    const open = isOpen(p, slot);
    return {
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
      properties: {
        id: p.id,
        name: p.name,
        occ,
        color: open ? HEX[crowdLevel(occ)] : CLOSED,
        open,
      },
    };
  });
  const lines = data.lines.map((l) => {
    const occ = l.occ[i] ?? 0;
    return {
      type: 'Feature' as const,
      geometry: {
        type: 'LineString' as const,
        coordinates: l.stops.map((s) => [s.lng, s.lat]),
      },
      properties: { id: l.id, name: l.name, mode: l.mode, occ, color: HEX[crowdLevel(occ)] },
    };
  });
  const heat = [
    ...data.places
      .filter((p) => isOpen(p, slot))
      .map((p) => ({ lng: p.lng, lat: p.lat, w: p.occ[i] ?? 0 })),
    ...data.lines
      .filter((l) => l.mode !== 'road')
      .flatMap((l) => l.stops.map((s) => ({ lng: s.lng, lat: s.lat, w: (l.occ[i] ?? 0) * 0.6 }))),
  ].map((h) => ({
    type: 'Feature' as const,
    geometry: { type: 'Point' as const, coordinates: [h.lng, h.lat] },
    properties: { w: h.w },
  }));
  const collection = <T,>(features: T[]) => ({ type: 'FeatureCollection' as const, features });
  return { places: collection(places), lines: collection(lines), heat: collection(heat) };
}

function addLayers(map: MapLibreMap) {
  const empty = { type: 'FeatureCollection' as const, features: [] };
  map.addSource('heat', { type: 'geojson', data: empty });
  map.addSource('lines', { type: 'geojson', data: empty });
  map.addSource('places', { type: 'geojson', data: empty });
  map.addLayer({
    id: 'crowd-heat',
    type: 'heatmap',
    source: 'heat',
    maxzoom: 15,
    paint: {
      'heatmap-weight': ['interpolate', ['linear'], ['get', 'w'], 0, 0, 1, 1],
      'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 9, 0.8, 14, 1.6],
      'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 9, 18, 12, 38, 15, 60],
      'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 12, 0.75, 15, 0.25],
      'heatmap-color': [
        'interpolate',
        ['linear'],
        ['heatmap-density'],
        0,
        'rgba(62,123,90,0)',
        0.2,
        'rgba(62,123,90,0.45)',
        0.45,
        'rgba(242,183,5,0.6)',
        0.7,
        'rgba(233,131,91,0.75)',
        1,
        'rgba(163,36,27,0.85)',
      ],
    },
  });
  map.addLayer({
    id: 'roads',
    type: 'line',
    source: 'lines',
    filter: ['==', ['get', 'mode'], 'road'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['get', 'color'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2, 14, 5],
      'line-opacity': 0.55,
      'line-dasharray': [2, 1.5],
    },
  });
  map.addLayer({
    id: 'transit',
    type: 'line',
    source: 'lines',
    filter: ['!=', ['get', 'mode'], 'road'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['get', 'color'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3, 14, 7],
      'line-opacity': 0.9,
    },
  });
  map.addLayer({
    id: 'place-dots',
    type: 'circle',
    source: 'places',
    paint: {
      'circle-color': ['get', 'color'],
      'circle-radius': [
        'interpolate',
        ['linear'],
        ['zoom'],
        10,
        ['+', 4, ['*', 5, ['get', 'occ']]],
        15,
        ['+', 9, ['*', 10, ['get', 'occ']]],
      ],
      'circle-stroke-color': '#ffffff',
      'circle-stroke-width': 2,
    },
  });
  map.addLayer({
    id: 'place-labels',
    type: 'symbol',
    source: 'places',
    minzoom: 12,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Regular'],
      'text-size': 12,
      'text-offset': [0, 1.3],
      'text-anchor': 'top',
      'text-max-width': 9,
    },
    paint: { 'text-color': '#1c1b18', 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 },
  });
}

export function CrowdMap({
  cityId,
  onPlan,
}: {
  cityId: string;
  onPlan: (placeId: string) => void;
}) {
  const { t } = useI18n();
  const container = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const [noMap, setNoMap] = useState(false);
  const [data, setData] = useState<MapResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api.map(cityId));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('state.error'));
    }
  }, [cityId, t]);

  // Data: on open, on city change, and every minute so "Now" stays live.
  useEffect(() => {
    setData(null);
    setSelected(null);
    setIndex(0);
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  // The map itself, created once per visit to the tab.
  useEffect(() => {
    if (!webglAvailable()) {
      setNoMap(true);
      return;
    }
    let cancelled = false;
    let map: MapLibreMap | null = null;
    loadMapLibre()
      .then((lib) => {
        if (cancelled || !container.current) return;
        const created = new lib.Map({
          container: container.current,
          style: STYLE_URL,
          center: [72.8777, 19.076],
          zoom: 10.6,
          attributionControl: { compact: true },
          // The map sits inside a scrolling page: one finger / the wheel scrolls the page,
          // two fingers / ctrl+wheel move the map. Otherwise the list below is unreachable.
          cooperativeGestures: true,
        });
        map = created;
        created.addControl(new lib.NavigationControl({ showCompass: false }), 'top-right');
        created.on('load', () => {
          addLayers(created);
          setReady(true);
        });
        created.on('click', 'place-dots', (event) => {
          const id = event.features?.[0]?.properties?.id;
          if (typeof id === 'string') setSelected(id);
        });
        created.on('mouseenter', 'place-dots', () => {
          created.getCanvas().style.cursor = 'pointer';
        });
        created.on('mouseleave', 'place-dots', () => {
          created.getCanvas().style.cursor = '';
        });
        mapRef.current = created;
      })
      .catch(() => {
        if (!cancelled) setNoMap(true);
      });
    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  // Centre on the city once both the map and that city's data are there.
  const centre = data ? `${data.cityId}` : '';
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !data) return;
    if (data.places.length === 0) {
      map.jumpTo({ center: [data.center.lng, data.center.lat], zoom: 11 });
      return;
    }
    const lngs = data.places.map((p) => p.lng);
    const lats = data.places.map((p) => p.lat);
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 28, maxZoom: 13, duration: 0 },
    );
    // Only when the city changes or the map becomes ready, not on every refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centre, ready]);

  // Paint the selected moment.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !data) return;
    const layers = layersAt(data, index);
    (map.getSource('heat') as GeoJSONSource | undefined)?.setData(layers.heat);
    (map.getSource('lines') as GeoJSONSource | undefined)?.setData(layers.lines);
    (map.getSource('places') as GeoJSONSource | undefined)?.setData(layers.places);
  }, [data, index, ready]);

  // "Play the day": step through the hours.
  useEffect(() => {
    if (!playing || !data) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % data.slots.length), 900);
    return () => window.clearInterval(timer);
  }, [playing, data]);

  const slot = data?.slots[index] ?? '';
  const ranked = useMemo(() => {
    if (!data) return { busiest: [], quietest: [] };
    const open = data.places
      .filter((p) => isOpen(p, slot) && (p.occ[index] ?? 0) > 0)
      .map((p) => ({ place: p, occ: p.occ[index] ?? 0 }))
      .sort((a, b) => b.occ - a.occ);
    return { busiest: open.slice(0, 5), quietest: open.slice(-5).reverse() };
  }, [data, index, slot]);

  function focus(place: MapPlace) {
    setSelected(place.id);
    // The lists sit below the map: bring the map (and the place card under it) into view.
    frame.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    mapRef.current?.flyTo({ center: [place.lng, place.lat], zoom: 13.5, duration: 800 });
  }

  if (error && !data) {
    return <ErrorState message={error} retryLabel={t('state.retry')} onRetry={() => void load()} />;
  }

  const chosen = data?.places.find((p) => p.id === selected) ?? null;
  const rain = data?.rain[index] ?? 0;
  const timeText =
    index === 0
      ? t('map.now')
      : `${timeLabel(slot)}${data && slotDate(slot) !== slotDate(data.slots[0] ?? slot) ? ` · ${dateLabel(slot)}` : ''}`;

  return (
    <section className={styles.mapScreen} aria-labelledby="map-title">
      <div className={styles.intro}>
        <h1 id="map-title" className={styles.screenTitle}>
          {t('map.title')}
        </h1>
        <p className={styles.subtitle}>{t('map.subtitle')}</p>
      </div>

      <div ref={frame} className={styles.mapFrame}>
        {noMap ? (
          <p className={styles.mapFallback}>{t('map.noWebgl')}</p>
        ) : (
          <div ref={container} className={styles.mapCanvas} />
        )}
        {!data ? (
          <div className={styles.mapLoading}>
            <Loading label={t('state.loading')} lines={2} />
          </div>
        ) : null}
        <div className={styles.mapLegend} aria-hidden="true">
          {(Object.keys(HEX) as CrowdLevel[]).map((level) => (
            <span key={level}>
              <i style={{ background: HEX[level] }} />
              {t(`level.${level}`)}
            </span>
          ))}
        </div>
      </div>

      {data ? (
        <div className={styles.mapControls}>
          <div className={styles.mapTimeRow}>
            <label htmlFor="map-time" className={styles.mapTime}>
              <span className={styles.modeChipLabel}>{t('map.time')}</span>{' '}
              <strong className="mono">{timeText}</strong>
            </label>
            <button type="button" className="btn" onClick={() => setPlaying((p) => !p)}>
              {playing ? `⏸ ${t('map.pause')}` : `▶ ${t('map.play')}`}
            </button>
          </div>
          <input
            id="map-time"
            type="range"
            min={0}
            max={data.slots.length - 1}
            step={1}
            value={index}
            aria-valuetext={timeText}
            onChange={(e) => {
              setPlaying(false);
              setIndex(Number(e.target.value));
            }}
          />
          <p className={styles.mapWeather}>
            {rain >= 0.3 ? `🌧 ${t('map.rain', { mm: rain })}` : `🌤 ${t('map.dry')}`}
          </p>
          <p className={styles.hint}>{t('map.updated')}</p>
        </div>
      ) : null}

      {chosen ? (
        <div className={styles.mapCard} role="status">
          <div className={styles.modeHead}>
            <h2 className={styles.sectionTitle}>{chosen.name}</h2>
            <button
              type="button"
              className="btn btn-quiet"
              aria-label="Close"
              onClick={() => setSelected(null)}
            >
              ✕
            </button>
          </div>
          <p className={styles.modeLine}>{t(`kind.${chosen.kind}`)}</p>
          <div className={styles.modeChips}>
            {isOpen(chosen, slot) ? (
              <CrowdChip
                level={crowdLevel(chosen.occ[index] ?? 0)}
                label={t(`level.${crowdLevel(chosen.occ[index] ?? 0)}`)}
                detail={pct(chosen.occ[index] ?? 0)}
              />
            ) : (
              <span className={styles.modeChipLabel}>{t('map.closed')}</span>
            )}
            <span className="mono">{timeText}</span>
          </div>
          {chosen.signals > 0 ? (
            <p className={styles.hint}>{t('map.reports', { n: chosen.signals })}</p>
          ) : null}
          <button type="button" className="btn btn-red" onClick={() => onPlan(chosen.id)}>
            {t('map.planHere')}
          </button>
        </div>
      ) : null}

      {data ? (
        <div className={styles.mapLists}>
          {(
            [
              [index === 0 ? 'map.busiestNow' : 'map.busiest', ranked.busiest],
              [index === 0 ? 'map.quietestNow' : 'map.quietest', ranked.quietest],
            ] as const
          ).map(([key, rows]) => (
            <div key={key}>
              <h2 className={styles.sectionTitle}>{t(key, { time: timeText })}</h2>
              <ol className={styles.mapList}>
                {rows.map(({ place, occ }) => (
                  <li key={place.id}>
                    <button type="button" onClick={() => focus(place)}>
                      <span>{place.name}</span>
                      <CrowdChip level={crowdLevel(occ)} label={pct(occ)} />
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

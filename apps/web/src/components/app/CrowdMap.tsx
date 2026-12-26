'use client';

import {
  crowdLevel,
  haversineKm,
  inWindow,
  slotDate,
  slotIndex,
  type CrowdLevel,
} from '@bheed/core';
import type * as MapLibreModule from 'maplibre-gl';
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CloudRain,
  Layers,
  LocateFixed,
  Pause,
  Play,
  Radio,
  Sun,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CrowdChip } from '@/components/ui/CrowdChip';
import { ErrorState, Loading } from '@/components/ui/States';
import { api, type MapResponse } from '@/lib/api';
import { dateLabel, LEVEL_COLOR, pct, timeLabel } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { LiveLocation } from '@/lib/useLiveLocation';
import styles from './app.module.css';
import { KindIcon } from './icons';
import { reveal, revealAt, spring } from './motion';
import { PlacePhoto } from './PlacePhoto';

/** Free vector tiles, no key needed. Positron is light and quiet, so the crowd colours lead;
 *  Dark makes the red heat glow; Liberty adds buildings, parks and water for finding your way. */
const STYLES = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
  detailed: 'https://tiles.openfreemap.org/styles/liberty',
} as const;
type MapStyle = keyof typeof STYLES;
const STYLE_LABEL = {
  light: 'map.styleLight',
  dark: 'map.styleDark',
  detailed: 'map.styleDetailed',
} as const;
type LayerKey = 'traffic' | 'heat' | 'places' | 'transit';
const LAYER_IDS: Record<LayerKey, string[]> = {
  traffic: ['traffic'],
  heat: ['crowd-heat'],
  places: ['place-halo', 'place-dots', 'place-labels', 'place-selected'],
  transit: ['roads', 'transit'],
};
const REFRESH_MS = 60_000;
/** The map opens on the city itself; forts and falls further out are a pinch away. */
const CITY_KM = 18;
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

/** The crowd scale as literal colours (MapLibre cannot read CSS variables): ink to red.
 *  On the dark map "quiet" is white, so it still stands out. */
const RED = '#e1251b';
function palette(style: MapStyle): Record<CrowdLevel, string> {
  return {
    seats_likely: style === 'dark' ? '#f5f5f5' : '#0c0c0d',
    standing_room: '#f08c87',
    packed: RED,
    avoid: style === 'dark' ? '#ff5a4f' : '#8c0d08',
  };
}
const CLOSED = '#a1a1a6';

function levelColor(style: MapStyle): ExpressionSpecification {
  const c = palette(style);
  return [
    'case',
    ['!', ['get', 'open']],
    CLOSED,
    [
      'match',
      ['get', 'level'],
      'seats_likely',
      c.seats_likely,
      'standing_room',
      c.standing_room,
      'packed',
      c.packed,
      c.avoid,
    ],
  ];
}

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
    return {
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
      properties: {
        id: p.id,
        name: p.name,
        occ,
        level: crowdLevel(occ),
        open: isOpen(p, slot),
        hidden: p.hidden,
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
      properties: { id: l.id, name: l.name, mode: l.mode, occ, level: crowdLevel(occ), open: true },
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

function addLayers(map: MapLibreMap, style: MapStyle) {
  if (map.getSource('places')) return;
  const dark = style === 'dark';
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
      'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 9, 20, 12, 40, 15, 64],
      'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 12, dark ? 0.85 : 0.7, 15, 0.25],
      // One hue: transparent, through a soft blush, to deep signal red.
      'heatmap-color': [
        'interpolate',
        ['linear'],
        ['heatmap-density'],
        0,
        'rgba(225,37,27,0)',
        0.2,
        'rgba(240,140,135,0.35)',
        0.45,
        'rgba(232,90,80,0.55)',
        0.7,
        'rgba(225,37,27,0.72)',
        1,
        dark ? 'rgba(255,70,60,0.9)' : 'rgba(140,13,8,0.85)',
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
      'line-color': levelColor(style),
      'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2, 14, 5],
      'line-opacity': 0.6,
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
      'line-color': levelColor(style),
      'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3, 14, 7],
      'line-opacity': 0.9,
    },
  });
  // A soft halo under every place, bigger the busier it is.
  map.addLayer({
    id: 'place-halo',
    type: 'circle',
    source: 'places',
    filter: ['get', 'open'],
    paint: {
      'circle-color': levelColor(style),
      'circle-opacity': 0.16,
      'circle-blur': 0.4,
      'circle-radius': [
        'interpolate',
        ['linear'],
        ['zoom'],
        10,
        ['+', 8, ['*', 12, ['get', 'occ']]],
        15,
        ['+', 18, ['*', 26, ['get', 'occ']]],
      ],
    },
  });
  map.addLayer({
    id: 'place-dots',
    type: 'circle',
    source: 'places',
    paint: {
      'circle-color': levelColor(style),
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 5, 15, 10],
      'circle-stroke-color': ['case', ['get', 'hidden'], RED, dark ? '#0c0c0d' : '#ffffff'],
      'circle-stroke-width': ['case', ['get', 'hidden'], 2.5, 2],
    },
  });
  // The chosen place gets a red ring.
  map.addLayer({
    id: 'place-selected',
    type: 'circle',
    source: 'places',
    filter: ['==', ['get', 'id'], ''],
    paint: {
      'circle-color': 'rgba(0,0,0,0)',
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 12, 15, 19],
      'circle-stroke-color': RED,
      'circle-stroke-width': 3,
    },
  });
  map.addLayer({
    id: 'place-labels',
    type: 'symbol',
    source: 'places',
    minzoom: 11.5,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Regular'],
      'text-size': 12,
      'text-offset': [0, 1.35],
      'text-anchor': 'top',
      'text-max-width': 9,
    },
    paint: {
      'text-color': dark ? '#f5f5f5' : '#0c0c0d',
      'text-halo-color': dark ? '#0c0c0d' : '#ffffff',
      'text-halo-width': 1.6,
    },
  });
}

/** Every road coloured by its speed right now, under the crowd layers. Off without a key. */
function addTraffic(map: MapLibreMap, style: MapStyle, tiles: MapResponse['traffic']['tiles']) {
  if (!tiles || map.getSource('traffic') || !map.getLayer('crowd-heat')) return;
  map.addSource('traffic', {
    type: 'raster',
    tiles: [style === 'dark' ? tiles.dark : tiles.light],
    tileSize: 512,
    maxzoom: 20,
    attribution: '<a href="https://www.tomtom.com" target="_blank">© TomTom</a>',
  });
  map.addLayer({ id: 'traffic', type: 'raster', source: 'traffic' }, 'crowd-heat');
}

/** Clock time in India of an ISO instant: "6:42 pm". */
const istTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
  });

export function CrowdMap({
  cityId,
  location,
  onPlan,
  onOpen,
}: {
  cityId: string;
  location: LiveLocation;
  onPlan: (placeId: string) => void;
  onOpen: (placeId: string) => void;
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
  const [mapStyle, setMapStyle] = useState<MapStyle>('light');
  const styleRef = useRef<MapStyle>('light');
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({
    traffic: true,
    heat: true,
    places: true,
    transit: true,
  });
  const [showLayers, setShowLayers] = useState(false);
  const [styleTick, setStyleTick] = useState(0);
  const libRef = useRef<MapLibre | null>(null);
  const userMarker = useRef<{ remove: () => void } | null>(null);

  // Only the latest request may answer: a slow one for the last city must not replace this one.
  const run = useRef(0);
  const load = useCallback(async () => {
    const id = ++run.current;
    try {
      const next = await api.map(cityId);
      if (id !== run.current) return;
      setData(next);
      setError(null);
    } catch (e) {
      if (id === run.current) setError(e instanceof Error ? e.message : '');
    }
  }, [cityId]);

  // Data: on open, on city change, and every minute so "Now" stays live.
  useEffect(() => {
    setData(null);
    setError(null);
    setSelected(null);
    setPlaying(false);
    setIndex(0);
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    return () => {
      run.current += 1;
      window.clearInterval(timer);
    };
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
          style: STYLES[styleRef.current],
          center: [73.1812, 22.3072],
          zoom: 11.5,
          attributionControl: { compact: true },
          // The map sits inside a scrolling page: one finger / the wheel scrolls the page,
          // two fingers / ctrl+wheel move the map. Otherwise the list below is unreachable.
          cooperativeGestures: true,
        });
        map = created;
        created.addControl(
          new lib.NavigationControl({ showCompass: true, visualizePitch: true }),
          'top-right',
        );
        // Also after a style switch, which drops our sources and layers.
        created.once('load', () => {
          // Start with the attribution folded into its (i) button; it stays one tap away.
          container.current
            ?.querySelector('.maplibregl-ctrl-attrib')
            ?.classList.remove('maplibregl-compact-show');
        });
        created.on('style.load', () => {
          addLayers(created, styleRef.current);
          setReady(true);
          setStyleTick((n) => n + 1);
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
        libRef.current = lib;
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
    const inCity = data.places.filter((p) => haversineKm(data.center, p) <= CITY_KM);
    const shown = inCity.length >= 3 ? inCity : data.places;
    const lngs = shown.map((p) => p.lng);
    const lats = shown.map((p) => p.lat);
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: { top: 70, bottom: 60, left: 30, right: 60 }, maxZoom: 13.5, duration: 0 },
    );
    // Only when the city changes or the map becomes ready, not on every refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centre, ready]);

  // Paint the selected moment.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !data) return;
    addTraffic(map, styleRef.current, data.traffic.tiles);
    const geo = layersAt(data, index);
    (map.getSource('heat') as GeoJSONSource | undefined)?.setData(geo.heat);
    (map.getSource('lines') as GeoJSONSource | undefined)?.setData(geo.lines);
    (map.getSource('places') as GeoJSONSource | undefined)?.setData(geo.places);
    for (const [key, ids] of Object.entries(LAYER_IDS) as [LayerKey, string[]][]) {
      for (const id of ids) {
        // Traffic is measured, so it only belongs to "Now".
        const shown = layers[key] && (key !== 'traffic' || index === 0);
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', shown ? 'visible' : 'none');
      }
    }
  }, [data, index, ready, styleTick, layers]);

  // Ring the chosen place.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !map.getLayer('place-selected')) return;
    map.setFilter('place-selected', ['==', ['get', 'id'], selected ?? '']);
  }, [selected, ready, styleTick]);

  function switchStyle(next: MapStyle) {
    if (next === mapStyle) return;
    styleRef.current = next;
    setMapStyle(next);
    mapRef.current?.setStyle(STYLES[next]);
  }

  // The person's dot follows them; the map only moves to it when they ask.
  const { point: me, ask: askLocation } = location;
  const wantsMe = useRef(false);
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || !ready || !me) return;
    const el = document.createElement('div');
    el.className = styles.userDot ?? '';
    userMarker.current?.remove();
    userMarker.current = new lib.Marker({ element: el }).setLngLat([me.lng, me.lat]).addTo(map);
    if (wantsMe.current) map.flyTo({ center: [me.lng, me.lat], zoom: 13.5, duration: 900 });
    wantsMe.current = false;
  }, [me, ready]);

  function locate() {
    if (me) {
      mapRef.current?.flyTo({ center: [me.lng, me.lat], zoom: 13.5, duration: 900 });
      return;
    }
    wantsMe.current = true;
    askLocation();
  }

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

  const busyRoads = useMemo(
    () =>
      (data?.lines ?? [])
        .filter((l) => l.mode === 'road')
        .map((road) => ({ road, occ: road.occ[index] ?? 0 }))
        .sort((a, b) => b.occ - a.occ)
        .slice(0, 5),
    [data, index],
  );

  function focusRoad(stops: MapResponse['lines'][number]['stops']) {
    const lngs = stops.map((s) => s.lng);
    const lats = stops.map((s) => s.lat);
    frame.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    mapRef.current?.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 60, maxZoom: 14, duration: 900 },
    );
  }

  function focus(place: MapPlace) {
    setSelected(place.id);
    // The lists sit below the map: bring the map (and the place card on it) into view.
    frame.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    mapRef.current?.flyTo({ center: [place.lng, place.lat], zoom: 14, duration: 900 });
  }

  const chosen = data?.places.find((p) => p.id === selected) ?? null;
  const rain = data?.rain[index] ?? 0;
  const lastSlot = data?.slots[data.slots.length - 1] ?? '';
  const timeText =
    index === 0
      ? t('map.now')
      : `${timeLabel(slot)}${data && slotDate(slot) !== slotDate(data.slots[0] ?? slot) ? ` · ${dateLabel(slot)}` : ''}`;
  const fill = data && data.slots.length > 1 ? (index / (data.slots.length - 1)) * 100 : 0;
  const toolsBottom = chosen ? 150 : 16;

  return (
    <section className={styles.mapScreen} aria-labelledby="map-title">
      <motion.div
        className={styles.intro}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <h1 id="map-title" className={styles.screenTitle}>
          {t('map.title')}
        </h1>
        <p className={styles.subtitle}>{t('map.subtitle')}</p>
      </motion.div>

      <motion.div
        ref={frame}
        className={`${styles.mapFrame} ${mapStyle === 'dark' ? styles.mapDark : ''}`}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
      >
        {noMap ? (
          <p className={styles.mapFallback}>{t('map.noWebgl')}</p>
        ) : (
          <div ref={container} className={styles.mapCanvas} />
        )}
        {!data ? (
          <div className={styles.mapLoading}>
            {error !== null ? (
              <ErrorState
                message={error || t('state.error')}
                retryLabel={t('state.retry')}
                onRetry={() => void load()}
              />
            ) : (
              <Loading label={t('state.loading')} lines={2} />
            )}
          </div>
        ) : null}

        <div className={styles.mapLegend} aria-hidden="true">
          <span>{t('map.legendQuiet')}</span>
          <span className={styles.legendBar} />
          <span>{t('map.legendPacked')}</span>
        </div>

        {noMap ? null : (
          <motion.div
            className={styles.mapTools}
            animate={{ bottom: toolsBottom }}
            transition={spring}
          >
            <button
              type="button"
              className={`${styles.mapTool} ${showLayers ? styles.mapToolOn : ''}`}
              onClick={() => setShowLayers((v) => !v)}
              aria-expanded={showLayers}
              aria-label={t('map.layers')}
            >
              <Layers size={19} strokeWidth={1.9} />
            </button>
            <button
              type="button"
              className={styles.mapTool}
              onClick={locate}
              aria-label={t('map.locate')}
            >
              <LocateFixed size={19} strokeWidth={1.9} />
            </button>
          </motion.div>
        )}

        <AnimatePresence>
          {showLayers ? (
            <motion.div
              className={styles.mapLayers}
              style={{ bottom: toolsBottom }}
              initial={{ opacity: 0, scale: 0.92, x: 12 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.92, x: 12 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className={styles.mapLayersTitle}>{t('map.layers')}</p>
              {(
                [
                  ...(data?.traffic.tiles ? [['traffic', 'map.traffic'] as const] : []),
                  ['heat', 'map.heat'],
                  ['places', 'map.places'],
                  ['transit', 'map.transit'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className={styles.switchRow}>
                  <span>{t(label)}</span>
                  <input
                    type="checkbox"
                    role="switch"
                    className={styles.switch}
                    checked={layers[key]}
                    onChange={() => setLayers((l) => ({ ...l, [key]: !l[key] }))}
                  />
                </label>
              ))}
              <div className={`${styles.segmented} ${styles.segSmall}`}>
                {(['light', 'dark', 'detailed'] as const).map((st) => (
                  <label key={st} className={mapStyle === st ? styles.segOn : undefined}>
                    <input
                      type="radio"
                      name="map-style"
                      checked={mapStyle === st}
                      onChange={() => switchStyle(st)}
                    />
                    {mapStyle === st ? (
                      <motion.span
                        layoutId="style-on"
                        className={styles.segPill}
                        transition={spring}
                      />
                    ) : null}
                    <span>{t(STYLE_LABEL[st])}</span>
                  </label>
                ))}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <AnimatePresence>
          {chosen ? (
            <motion.div
              key={chosen.id}
              className={styles.mapCard}
              role="status"
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={spring}
            >
              <button
                type="button"
                className={styles.mapCardClose}
                aria-label={t('place.close')}
                onClick={() => setSelected(null)}
              >
                <X size={16} strokeWidth={2.2} />
              </button>
              <span className={styles.mapCardPhoto}>
                <PlacePhoto src={chosen.photo?.small} alt="" kind={chosen.kind} />
              </span>
              <div className={styles.mapCardBody}>
                <span className={styles.eyebrow}>
                  <KindIcon kind={chosen.kind} size={13} />
                  {t(`kind.${chosen.kind}`)}
                </span>
                <h2>{chosen.name}</h2>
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
                  <span className={styles.modeChipLabel}>{timeText}</span>
                </div>
                <div className={styles.mapCardActions}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onPlan(chosen.id)}
                  >
                    {t('map.planHere')}
                  </button>
                  <button type="button" className="btn" onClick={() => onOpen(chosen.id)}>
                    {t('map.details')}
                  </button>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.div>

      {data ? (
        <motion.div className={styles.player} {...reveal}>
          <div className={styles.playerTop}>
            <motion.button
              type="button"
              className={styles.playBtn}
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? t('map.pause') : t('map.play')}
              whileTap={{ scale: 0.9 }}
            >
              {playing ? (
                <Pause size={20} strokeWidth={2.2} fill="currentColor" />
              ) : (
                <Play size={20} strokeWidth={2.2} fill="currentColor" style={{ marginLeft: 2 }} />
              )}
            </motion.button>
            <label htmlFor="map-time" className={styles.playerTime}>
              <span>{playing ? t('map.pause') : t('map.play')}</span>
              <strong>
                {index === 0 ? <Radio size={16} strokeWidth={2.2} aria-hidden="true" /> : null}
                {timeText}
              </strong>
            </label>
          </div>
          <input
            id="map-time"
            type="range"
            min={0}
            max={data.slots.length - 1}
            step={1}
            value={index}
            style={{ '--fill': `${fill}%` } as React.CSSProperties}
            aria-valuetext={timeText}
            onChange={(e) => {
              setPlaying(false);
              setIndex(Number(e.target.value));
            }}
          />
          <div className={styles.playerScale} aria-hidden="true">
            <span>{t('map.now')}</span>
            <span>{lastSlot ? timeLabel(lastSlot) : ''}</span>
          </div>
          <p className={styles.playerNote}>
            <span className={styles.playerWeather}>
              {rain >= 0.3 ? (
                <CloudRain size={18} strokeWidth={1.9} aria-hidden="true" />
              ) : (
                <Sun size={18} strokeWidth={1.9} aria-hidden="true" />
              )}
              {rain >= 0.3 ? t('map.rain', { mm: rain }) : t('map.dry')}
            </span>
            {t('map.updated')}
            {chosen && chosen.signals > 0 ? ` · ${t('map.reports', { n: chosen.signals })}` : ''}
          </p>
        </motion.div>
      ) : null}

      {data ? (
        <div className={styles.mapLists}>
          {(
            [
              [index === 0 ? 'map.busiestNow' : 'map.busiest', ranked.busiest],
              [index === 0 ? 'map.quietestNow' : 'map.quietest', ranked.quietest],
            ] as const
          ).map(([key, rows]) => (
            <motion.div key={key} className={styles.rankCard} {...reveal}>
              <h2 className={styles.rankTitle}>{t(key, { time: timeText })}</h2>
              <ol className={styles.rankList}>
                {rows.map(({ place, occ }, i) => (
                  <motion.li key={place.id} {...revealAt(i)}>
                    <button type="button" onClick={() => focus(place)}>
                      <span className={styles.rankNo}>{String(i + 1).padStart(2, '0')}</span>
                      <span className={styles.rankName}>
                        <strong>{place.name}</strong>
                        <span className={styles.rankBar}>
                          <motion.i
                            style={{ background: LEVEL_COLOR[crowdLevel(occ)] }}
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.max(4, Math.round(occ * 100))}%` }}
                            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </span>
                      </span>
                      <span className={styles.rankPct}>{pct(occ)}</span>
                      <ArrowRight size={16} className={styles.chev} aria-hidden="true" />
                    </button>
                  </motion.li>
                ))}
              </ol>
            </motion.div>
          ))}
          {busyRoads.length > 0 ? (
            <motion.div className={styles.rankCard} {...reveal}>
              <h2 className={styles.rankTitle}>
                {index === 0 ? t('map.roadsNow') : t('map.roadsAt', { time: timeText })}
              </h2>
              <p className={styles.sectionHint}>
                {data.traffic.updatedAt && index === 0
                  ? t('map.roadsLive', { time: istTime(data.traffic.updatedAt) })
                  : t('map.roadsTypical')}
              </p>
              <ol className={styles.rankList}>
                {busyRoads.map(({ road, occ }, i) => (
                  <motion.li key={road.id} {...revealAt(i)}>
                    <button type="button" onClick={() => focusRoad(road.stops)}>
                      <span className={styles.rankNo}>{String(i + 1).padStart(2, '0')}</span>
                      <span className={styles.rankName}>
                        <strong>{road.name}</strong>
                        <span className={styles.rankBar}>
                          <motion.i
                            style={{ background: LEVEL_COLOR[crowdLevel(occ)] }}
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.max(4, Math.round(occ * 100))}%` }}
                            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </span>
                      </span>
                      <span className={styles.rankPct}>
                        {road.live && index === 0
                          ? road.live.closed
                            ? t('map.roadClosed')
                            : t('map.kmh', { n: Math.round(road.live.speedKmh) })
                          : t(`traffic.${crowdLevel(occ)}`)}
                      </span>
                      <ArrowRight size={16} className={styles.chev} aria-hidden="true" />
                    </button>
                  </motion.li>
                ))}
              </ol>
            </motion.div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

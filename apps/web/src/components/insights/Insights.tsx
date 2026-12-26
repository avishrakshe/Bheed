'use client';

import { useEffect, useState } from 'react';
import { api, ApiError, type AnalyticsResponse, type PlatformAnalytics } from '@/lib/api';
import styles from './insights.module.css';

const STORAGE_KEY = 'bheed.analyticsKey';
const RANGES = [7, 30, 90] as const;

const full = new Intl.NumberFormat('en-IN');
const short = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const num = (n: number): string => (n >= 10_000 ? short.format(n) : full.format(n));

function dayLabel(date: string, weekday = false): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(weekday ? { weekday: 'short' } : {}),
    timeZone: 'UTC',
  });
}

const PAGE_NAMES: Record<string, string> = {
  home: 'Home page',
  explore: 'Explore',
  plan: 'Plan',
  'plan/result': 'Journey result',
  map: 'Map',
  reels: 'Hidden gems',
  more: 'More',
  'more/report': 'Crowd report',
};

function pageName(page: string): string {
  if (PAGE_NAMES[page]) return PAGE_NAMES[page];
  if (page.startsWith('place/')) {
    const id = page.slice(6).replace(/-/g, ' ');
    return `Place · ${id.charAt(0).toUpperCase()}${id.slice(1)}`;
  }
  return page;
}

/** A clean axis top: an even number under 10, else 1/2/4/5/10 × a power of ten. */
function niceMax(max: number): number {
  if (max <= 4) return 4;
  if (max < 10) return Math.ceil(max / 2) * 2;
  const step = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 4, 5, 10]) if (m * step >= max) return m * step;
  return 10 * step;
}

/** Column with a 4px rounded data end and a square foot on the baseline. */
function columnPath(x: number, top: number, w: number, base: number): string {
  const h = base - top;
  if (h <= 0) return '';
  const r = Math.min(4, h, w / 2);
  return `M${x},${base}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${base}Z`;
}

function DailyChart({ daily, platform }: { daily: PlatformAnalytics['daily']; platform: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = 210;
  const pad = { l: 40, r: 8, t: 14, b: 26 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const base = pad.t + plotH;
  const max = niceMax(Math.max(1, ...daily.map((d) => d.views)));
  const band = plotW / daily.length;
  const barW = Math.min(24, Math.max(2, band - 2));
  const y = (v: number) => base - (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const xLabels = [0, Math.floor((daily.length - 1) / 2), daily.length - 1];
  const active = hover === null ? null : daily[hover];
  const total = daily.reduce((n, d) => n + d.views, 0);

  return (
    <div className={styles.chart} onMouseLeave={() => setHover(null)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${platform}: ${full.format(total)} views over ${daily.length} days`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className={styles.grid} />
            <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className={styles.axis}>
              {num(t)}
            </text>
          </g>
        ))}
        {hover !== null ? (
          <rect
            x={pad.l + band * hover}
            y={pad.t}
            width={band}
            height={plotH}
            className={styles.hoverBand}
          />
        ) : null}
        {daily.map((d, i) => (
          <path
            key={d.date}
            d={columnPath(pad.l + band * i + (band - barW) / 2, y(d.views), barW, base)}
            className={styles.bar}
          />
        ))}
        {xLabels.map((i, n) => {
          const d = daily[i];
          if (!d || (n > 0 && i === xLabels[n - 1])) return null;
          return (
            <text
              key={d.date}
              x={pad.l + band * (i + 0.5)}
              y={H - 6}
              textAnchor={n === 0 ? 'start' : n === 2 ? 'end' : 'middle'}
              className={styles.axis}
            >
              {dayLabel(d.date)}
            </text>
          );
        })}
        {daily.map((d, i) => (
          <rect
            key={`hit-${d.date}`}
            x={pad.l + band * i}
            y={pad.t}
            width={band}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onTouchStart={() => setHover(i)}
          />
        ))}
      </svg>
      {active && hover !== null ? (
        <div
          className={styles.tooltip}
          style={{
            left: `${((pad.l + band * (hover + 0.5)) / W) * 100}%`,
            top: `${(y(active.views) / H) * 100}%`,
          }}
          role="status"
        >
          <strong>{dayLabel(active.date, true)}</strong>
          <span>
            <i className={styles.swatch} aria-hidden="true" /> {full.format(active.views)} views
          </span>
          <span className={styles.tooltipSub}>{full.format(active.visitors)} visitors</span>
        </div>
      ) : null}
    </div>
  );
}

function Tile({ label, views, visitors }: { label: string; views: number; visitors: number }) {
  return (
    <div className={styles.tile}>
      <span className={styles.tileLabel}>{label}</span>
      <span className={styles.tileValue}>{num(views)}</span>
      <span className={styles.tileSub}>
        views · {num(visitors)} {visitors === 1 ? 'visitor' : 'visitors'}
      </span>
    </div>
  );
}

function PlatformPanel({
  title,
  note,
  data,
  days,
}: {
  title: string;
  note: string;
  data: PlatformAnalytics;
  days: number;
}) {
  const top = data.pages[0]?.views ?? 0;
  return (
    <section className={styles.panel} aria-label={title}>
      <header className={styles.panelHead}>
        <h2>{title}</h2>
        <p>{note}</p>
      </header>
      <div className={styles.tiles}>
        <Tile label="Today" {...data.today} />
        <Tile label="Last 7 days" {...data.last7} />
        <Tile label={`Last ${days} days`} {...data.total} />
      </div>

      <h3 className={styles.sub}>Views per day</h3>
      <DailyChart daily={data.daily} platform={title} />

      <h3 className={styles.sub}>Top pages · last {days} days</h3>
      {data.pages.length === 0 ? (
        <p className={styles.empty}>No views yet.</p>
      ) : (
        <ol className={styles.pages}>
          {data.pages.map((p) => (
            <li key={p.page}>
              <span className={styles.pageName} title={p.page}>
                {pageName(p.page)}
              </span>
              <span className={styles.pageTrack} aria-hidden="true">
                <span style={{ width: `${Math.max(2, (p.views / top) * 100)}%` }} />
              </span>
              <span className={styles.pageValue}>{full.format(p.views)}</span>
            </li>
          ))}
        </ol>
      )}

      <details className={styles.table}>
        <summary>Daily numbers</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Views</th>
              <th scope="col">Visitors</th>
            </tr>
          </thead>
          <tbody>
            {[...data.daily].reverse().map((d) => (
              <tr key={d.date}>
                <th scope="row">{dayLabel(d.date, true)}</th>
                <td>{full.format(d.views)}</td>
                <td>{full.format(d.visitors)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

type State =
  | { status: 'idle' }
  | { status: 'loading'; data?: AnalyticsResponse }
  | { status: 'ok'; data: AnalyticsResponse }
  | { status: 'error'; message: string };

export function Insights() {
  const [key, setKey] = useState('');
  const [draft, setDraft] = useState('');
  const [days, setDays] = useState<number>(30);
  const [state, setState] = useState<State>({ status: 'idle' });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) setKey(saved);
  }, []);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    setState((s) => ({ status: 'loading', data: 'data' in s ? s.data : undefined }));
    api
      .analytics(key, days)
      .then((data) => {
        if (cancelled) return;
        localStorage.setItem(STORAGE_KEY, key);
        setState({ status: 'ok', data });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 403) {
          localStorage.removeItem(STORAGE_KEY);
          setKey('');
        }
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : 'Could not load the numbers.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [key, days, tick]);

  const data = 'data' in state ? state.data : undefined;

  if (!key) {
    return (
      <main className={styles.page}>
        <form
          className={styles.login}
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) setKey(draft.trim());
          }}
        >
          <h1>Bheed insights</h1>
          <p>
            Page views for the website and the Android app. Enter the analytics key to open them.
          </p>
          <label htmlFor="analytics-key">Analytics key</label>
          <input
            id="analytics-key"
            type="password"
            autoComplete="current-password"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          {state.status === 'error' ? <p className={styles.error}>{state.message}</p> : null}
          <button type="submit" className={styles.primary}>
            Open insights
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.top}>
        <div>
          <h1>Bheed insights</h1>
          <p className={styles.meta}>
            {data ? `${dayLabel(data.from)} – ${dayLabel(data.to)} · India time` : 'Loading…'}
          </p>
        </div>
        <div className={styles.controls}>
          <div className={styles.range} role="group" aria-label="Time range">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={days === r}
                className={days === r ? styles.rangeOn : undefined}
                onClick={() => setDays(r)}
              >
                {r} days
              </button>
            ))}
          </div>
          <button type="button" className={styles.link} onClick={() => setTick((t) => t + 1)}>
            Refresh
          </button>
          <button
            type="button"
            className={styles.link}
            onClick={() => {
              localStorage.removeItem(STORAGE_KEY);
              setKey('');
              setDraft('');
              setState({ status: 'idle' });
            }}
          >
            Forget key
          </button>
        </div>
      </header>

      {state.status === 'error' ? <p className={styles.error}>{state.message}</p> : null}

      {data ? (
        <div className={`${styles.panels} ${state.status === 'loading' ? styles.stale : ''}`}>
          <PlatformPanel
            title="Website"
            note="Visits to the Bheed website in a browser."
            data={data.web}
            days={data.days}
          />
          <PlatformPanel
            title="Android app"
            note="Screens opened in the installed Bheed app."
            data={data.app}
            days={data.days}
          />
        </div>
      ) : state.status === 'loading' ? (
        <p className={styles.empty}>Loading…</p>
      ) : null}

      <p className={styles.foot}>
        A visitor is one device on one day, counted separately for the website and the app. Totals
        over several days add up each day&rsquo;s visitors. No cookies or personal data are used.
      </p>
    </main>
  );
}

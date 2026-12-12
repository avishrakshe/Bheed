'use client';

import { motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PHOTOS, sized, type PhotoKey } from '../photos';
import styles from '../site.module.css';

interface Stop {
  /** Label on the map. */
  label: string;
  /** What the photo shows, as the card's title. */
  title: string;
  time: string;
  what: string;
  crowd: number;
  photo: PhotoKey;
}

const STOPS: [Stop, ...Stop[]] = [
  {
    label: 'Andheri',
    title: 'Mumbai local',
    time: '4:40 PM',
    what: 'Board at Andheri: the 4:40, not the 6 PM crush',
    crowd: 38,
    photo: 'local',
  },
  {
    label: 'Sea Link',
    title: 'Bandra-Worli Sea Link',
    time: '5:05 PM',
    what: 'Across the bay from Bandra to Worli',
    crowd: 24,
    photo: 'seaLink',
  },
  {
    label: 'CSMT',
    title: 'Chhatrapati Shivaji Maharaj Terminus',
    time: '5:30 PM',
    what: 'The Gothic terminus, between the rushes',
    crowd: 52,
    photo: 'cst',
  },
  {
    label: 'Gateway of India',
    title: 'Gateway of India',
    time: '5:50 PM',
    what: 'Before the evening ferries fill the harbour',
    crowd: 31,
    photo: 'gateway',
  },
  {
    label: 'Marine Drive',
    title: 'Marine Drive',
    time: '6:15 PM',
    what: 'Sunset, with room on the sea wall',
    crowd: 44,
    photo: 'marineEvening',
  },
];
type Pt = [number, number];
type Pts = [Pt, ...Pt[]];
const WIDE = {
  w: 1440,
  h: 900,
  pts: [
    [300, 700],
    [600, 520],
    [860, 760],
    [1110, 560],
    [1360, 420],
  ] as Pts,
};
const TALL = {
  w: 900,
  h: 1100,
  pts: [
    [170, 120],
    [700, 320],
    [210, 560],
    [690, 780],
    [330, 990],
  ] as Pts,
};

/** A smooth curve through the points (Catmull-Rom as cubic Béziers). */
function curve(pts: Pt[]): string {
  const [first] = pts;
  if (!first) return '';
  let d = `M${first[0]},${first[1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    if (!p1 || !p2) continue;
    const p0 = pts[i - 1] ?? p1;
    const p3 = pts[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

/** Contour lines for the background, like an old survey map. Deterministic, so SSR matches. */
function contours(w: number, h: number): string[] {
  const centres: [number, number, number][] = [
    [0.18, 0.3, 1.1],
    [0.55, 0.62, 2.3],
    [0.86, 0.22, 3.7],
    [0.32, 0.9, 4.1],
    [0.95, 0.85, 5.3],
    [0.62, 0.1, 6.2],
  ];
  const out: string[] = [];
  for (const [cx, cy, seed] of centres) {
    for (let k = 1; k <= 9; k++) {
      const r = k * Math.min(w, h) * 0.045;
      let d = '';
      for (let a = 0; a <= 64; a++) {
        const th = (a / 64) * Math.PI * 2;
        const rr =
          r * (1 + 0.22 * Math.sin(3 * th + seed + k * 0.3) + 0.1 * Math.sin(5 * th + seed * 2));
        const x = cx * w + rr * Math.cos(th) * 1.3;
        const y = cy * h + rr * Math.sin(th);
        d += `${a ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
      }
      out.push(`${d}Z`);
    }
  }
  return out;
}

function useTall(): boolean {
  const [tall, setTall] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-aspect-ratio: 1/1)');
    const on = () => setTall(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return tall;
}

/** Crowd along the route, as a filled line that is revealed as the route is drawn. */
const CHART_W = 520;
const CHART_H = 90;
function chartPath(close: boolean): string {
  const pts: Pt[] = STOPS.map((s, i) => [
    (i / (STOPS.length - 1)) * CHART_W,
    CHART_H - (s.crowd / 70) * CHART_H,
  ]);
  const line = curve(pts);
  return close ? `${line} L${CHART_W},${CHART_H} L0,${CHART_H} Z` : line;
}

/** "A Sunday in Mumbai": the planned route draws itself across a contour map as you scroll. */
export function Route() {
  const ref = useRef<HTMLElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const tall = useTall();
  const layout = tall ? TALL : WIDE;
  const d = useMemo(() => curve(layout.pts), [layout]);
  const topo = useMemo(() => contours(1440, 900), []);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const drawn = useTransform(scrollYProgress, [0.08, 0.9], [0, 1], { clamp: true });
  const chartW = useTransform(drawn, (v) => v * CHART_W);
  const [head, setHead] = useState<Pt>(layout.pts[0]);
  const [fractions, setFractions] = useState<number[]>(STOPS.map((_, i) => i / (STOPS.length - 1)));
  const [active, setActive] = useState(0);

  // Where each stop sits along the path, as a fraction of its length.
  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const total = path.getTotalLength();
    const out: number[] = [];
    let s = 0;
    for (const [x, y] of layout.pts) {
      // Walk forward until the path passes close to this stop.
      let best = s;
      let bestDist = Infinity;
      for (let l = s; l <= total; l += 4) {
        const p = path.getPointAtLength(l);
        const dist = Math.hypot(p.x - x, p.y - y);
        if (dist < bestDist) {
          bestDist = dist;
          best = l;
        }
        if (dist > bestDist + 60) break;
      }
      out.push(best / total);
      s = best;
    }
    setFractions(out);
  }, [d, layout]);

  useMotionValueEvent(drawn, 'change', (v) => {
    const path = pathRef.current;
    if (path) {
      const p = path.getPointAtLength(v * path.getTotalLength());
      setHead([p.x, p.y]);
    }
    let a = 0;
    fractions.forEach((f, i) => {
      if (v >= f - 0.02) a = i;
    });
    setActive((prev) => (prev === a ? prev : a));
  });

  const stop = STOPS[active] ?? STOPS[0];
  const at = layout.pts[active] ?? layout.pts[0];
  const cardLeft = (at[0] / layout.w) * 100;
  const cardTop = (at[1] / layout.h) * 100;
  const flip = at[0] / layout.w > 0.55;

  const routeCard = (
    <motion.div
      className={`${styles.routeCard} ${tall ? styles.routeCardTall : ''}`}
      animate={tall ? undefined : { left: `${cardLeft}%`, top: `${cardTop}%` }}
      transition={{ type: 'spring', stiffness: 120, damping: 20 }}
      style={tall ? undefined : { x: flip ? 'calc(-100% - 28px)' : '28px', y: '-50%' }}
    >
      <motion.img
        key={stop.photo}
        src={sized(PHOTOS[stop.photo].src, 960)}
        alt={PHOTOS[stop.photo].alt}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35 }}
      />
      <div>
        <strong>{stop.title}</strong>
        <span>{stop.what}</span>
        <p className={styles.pills}>
          <em className={styles.pillRed}>{stop.time}</em>
          <em>{stop.crowd}% full</em>
        </p>
      </div>
    </motion.div>
  );

  return (
    <section ref={ref} id="route" className={styles.route} aria-labelledby="route-title">
      <div className={styles.routeSticky}>
        <svg
          className={styles.topo}
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          {topo.map((p, i) => (
            <path key={i} d={p} />
          ))}
        </svg>

        <div className={styles.routeHead}>
          <h2 id="route-title" className={styles.title}>
            A Sunday in Mumbai.
          </h2>
          <p className={styles.lede}>
            Andheri to Marine Drive, five stops and not one queue. Scroll to follow the plan Bheed
            made: which local, which hour, which side of the crowd.
          </p>
        </div>

        <div
          className={`${styles.routeBox} ${tall ? styles.routeBoxTall : ''}`}
          style={{ aspectRatio: `${layout.w} / ${layout.h}` }}
        >
          <svg
            viewBox={`0 0 ${layout.w} ${layout.h}`}
            className={styles.routeSvg}
            aria-hidden="true"
          >
            <path d={d} className={styles.routeBase} />
            <motion.path
              ref={pathRef}
              d={d}
              className={styles.routeLine}
              style={{ pathLength: drawn }}
            />
            {STOPS.map((s, i) => {
              const p = layout.pts[i];
              if (!p) return null;
              const [x, y] = p;
              return (
                <g key={s.label} className={i <= active ? styles.stopOn : styles.stop}>
                  <circle cx={x} cy={y} r={i === active ? 15 : 11} />
                  <text
                    x={x > layout.w * 0.6 ? x - 24 : x + 24}
                    y={y + 6}
                    textAnchor={x > layout.w * 0.6 ? 'end' : 'start'}
                  >
                    {s.label}
                  </text>
                </g>
              );
            })}
            <circle cx={head[0]} cy={head[1]} r={7} className={styles.routeHeadDot} />
          </svg>
          {tall ? null : routeCard}
        </div>
        {tall ? routeCard : null}

        <div className={styles.routeChart} aria-hidden="true">
          <div>
            <b>{stop.crowd}%</b>
            <span>
              Crowd at {stop.label} · {stop.time}
            </span>
          </div>
          <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} preserveAspectRatio="none">
            <defs>
              <clipPath id="route-chart-clip">
                <motion.rect x="0" y="0" height={CHART_H} width={chartW} />
              </clipPath>
            </defs>
            <path d={chartPath(true)} className={styles.chartGhost} />
            <g clipPath="url(#route-chart-clip)">
              <path d={chartPath(true)} className={styles.chartFill} />
              <path d={chartPath(false)} className={styles.chartLine} />
            </g>
          </svg>
        </div>
      </div>
    </section>
  );
}

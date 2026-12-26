'use client';

/* eslint-disable @next/next/no-img-element -- remote Wikimedia photos in a static export */
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { useRef, useState } from 'react';
import { APK_URL } from '@/lib/links';
import { PHOTOS, sized, type PhotoKey } from '../photos';
import styles from '../site.module.css';

interface Destination {
  photo: PhotoKey;
  name: string;
  place: string;
  region: string;
  state: string;
  kind: string;
  peak: string;
  best: string;
}

const DESTINATIONS: [Destination, ...Destination[]] = [
  {
    photo: 'mumbaiNight',
    name: 'Mumbai',
    place: 'Marine Drive',
    region: 'Marine Lines, Mumbai',
    state: 'Maharashtra',
    kind: 'Sea face',
    peak: 'Packed 6–9 PM',
    best: 'Go at 7 AM',
  },
  {
    photo: 'rann',
    name: 'Kutch',
    place: 'Rann of Kutch',
    region: 'Dholavira road, Gujarat',
    state: 'Gujarat',
    kind: 'Salt desert',
    peak: 'Busy at sunset',
    best: 'Go at sunrise',
  },
  {
    photo: 'ellora',
    name: 'Ellora',
    place: 'Kailasa temple',
    region: 'Chhatrapati Sambhajinagar, Maharashtra',
    state: 'Maharashtra',
    kind: 'Rock-cut temple',
    peak: 'Packed 11 AM–2 PM',
    best: 'Go at opening',
  },
  {
    photo: 'dwarka',
    name: 'Dwarka',
    place: 'Dwarkadhish temple',
    region: 'Dwarka, Gujarat',
    state: 'Gujarat',
    kind: 'Temple town',
    peak: 'Packed at evening aarti',
    best: 'Go mid-morning',
  },
  {
    photo: 'unity',
    name: 'Ekta Nagar',
    place: 'Statue of Unity',
    region: 'Ekta Nagar, Gujarat',
    state: 'Gujarat',
    kind: 'Monument',
    peak: 'Packed on weekends',
    best: 'Go on a weekday',
  },
];

const LAST = DESTINATIONS.length - 1;
/** Each stop holds still for most of its stretch of scroll, then the camera flies to the next. */
const HOLD = 0.6;

function Layer({ i, t, d }: { i: number; t: MotionValue<number>; d: Destination }) {
  const first = i === 0;
  const last = i === LAST;
  const opacity = useTransform(
    t,
    first
      ? [i + HOLD, i + 1]
      : last
        ? [i - 1 + HOLD, i - 0.05]
        : [i - 1 + HOLD, i - 0.05, i + HOLD, i + 1],
    first ? [1, 0] : last ? [0, 1] : [0, 1, 1, 0],
  );
  // Arrive from a little further out, drift during the hold, then rush past the camera.
  const scale = useTransform(t, [i - 1 + HOLD, i, i + HOLD, i + 1], [1.25, 1, 1.06, 1.7]);
  const blur = useTransform(t, [i + HOLD, i + 1], [0, 14]);
  const filter = useTransform(blur, (b) => (b > 0.1 ? `blur(${b}px)` : 'none'));
  // The name leaves quickly and the next one lands late, so two names never overlap.
  const titleOpacity = useTransform(
    t,
    first
      ? [i + HOLD, i + HOLD + 0.15]
      : last
        ? [i - 0.2, i]
        : [i - 0.2, i, i + HOLD, i + HOLD + 0.15],
    first ? [1, 0] : last ? [0, 1] : [0, 1, 1, 0],
  );
  const titleY = useTransform(t, [i - 0.2, i, i + HOLD, i + HOLD + 0.15], [70, 0, 0, -90]);
  const titleScale = useTransform(t, [i + HOLD, i + HOLD + 0.15], [1, 1.2]);

  return (
    <>
      <motion.div className={styles.flyLayer} style={{ opacity, scale, filter }}>
        <img
          src={sized(PHOTOS[d.photo].src, 1920)}
          alt={`${PHOTOS[d.photo].alt}, ${PHOTOS[d.photo].where}`}
          loading={first ? 'eager' : 'lazy'}
          fetchPriority={first ? 'high' : 'auto'}
        />
      </motion.div>
      <motion.h2
        className={styles.flyName}
        style={{
          opacity: titleOpacity,
          y: titleY,
          scale: titleScale,
          // Fit long names on one line: about 0.62 em per letter in 92% of the width.
          fontSize: `min(17vw, 250px, ${(92 / (d.name.length * 0.62)).toFixed(1)}vw)`,
        }}
        aria-hidden={!first}
      >
        {d.name}
      </motion.h2>
    </>
  );
}

/** The opening: full-screen places that the page flies between as you scroll. */
export function Fly() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const t = useTransform(scrollYProgress, [0, 1], [0, LAST + HOLD]);
  const [active, setActive] = useState(0);
  useMotionValueEvent(t, 'change', (v) => {
    const next = Math.min(LAST, Math.max(0, Math.floor(v + (1 - HOLD) / 2 + 0.05)));
    setActive((a) => (a === next ? a : next));
  });
  const hint = useTransform(scrollYProgress, [0, 0.05], [1, 0]);
  const d = DESTINATIONS[active] ?? DESTINATIONS[0];

  function jump(i: number) {
    const el = ref.current;
    if (!el) return;
    const top = el.offsetTop;
    const span = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + (span * i) / (LAST + HOLD), behavior: 'smooth' });
  }

  return (
    <section
      ref={ref}
      className={styles.fly}
      style={{ height: `${(DESTINATIONS.length + 0.6) * 100}vh` }}
      aria-label="Places Bheed knows"
    >
      <div className={styles.flySticky}>
        {DESTINATIONS.map((dest, i) => (
          <Layer key={dest.name} i={i} t={t} d={dest} />
        ))}
        <div className={styles.flyShade} aria-hidden="true" />

        <ol className={styles.flyList}>
          {DESTINATIONS.map((dest, i) => (
            <li key={dest.name} className={i === active ? styles.flyListOn : undefined}>
              <button type="button" onClick={() => jump(i)}>
                {dest.place}, {dest.state}
                <i aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>

        <div className={styles.flyIntro}>
          <h1 className={styles.flyLede}>
            Everyone had the same idea. Bheed tells you when the crowd isn’t there, for places,
            trains, buses and roads across Gujarat and Maharashtra.
          </h1>
          <div className={styles.flyCtas}>
            <a href={APK_URL} className={`${styles.btn} ${styles.btnRed}`} download>
              Download APK <span aria-hidden="true">↓</span>
            </a>
            <a href="#how" className={`${styles.btn} ${styles.btnGhost}`}>
              How it works
            </a>
          </div>
        </div>

        <motion.div
          key={d.name}
          className={styles.flyCard}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <strong>{d.place}</strong>
          <span>{d.region}</span>
          <p>
            <em>{d.kind}</em>
            <em>{d.peak}</em>
            <em className={styles.pillRed}>{d.best}</em>
          </p>
        </motion.div>

        <motion.div className={styles.flyHint} style={{ opacity: hint }} aria-hidden="true">
          <span />
          Scroll to fly
        </motion.div>
      </div>
    </section>
  );
}

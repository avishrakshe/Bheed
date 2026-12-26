'use client';

/* eslint-disable @next/next/no-img-element -- remote Wikimedia photos in a static export */
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { PHOTOS, sized, type PhotoKey } from '../photos';
import styles from '../site.module.css';

/**
 * The photos the intro flashes through, ending on the hero's first photo so the hand-off has
 * no cut. Each is held for its own time: slow, then a blur of places, then slow again.
 */
interface Step {
  photo: PhotoKey;
  label: string;
  hold: number;
  /** Where to anchor the crop, for photos whose subject is not in the middle. */
  focus?: string;
}

/** Only photos that still read well cut to a wide rectangle. */
const REEL: Step[] = [
  { photo: 'gir', label: 'Gir, Gujarat', hold: 420, focus: '50% 22%' },
  { photo: 'rann', label: 'Rann of Kutch, Gujarat', hold: 320 },
  { photo: 'raniKiVav', label: 'Rani ki Vav, Patan', hold: 230 },
  { photo: 'dwarka', label: 'Dwarka, Gujarat', hold: 160 },
  { photo: 'somnath', label: 'Somnath, Gujarat', hold: 110, focus: '50% 15%' },
  { photo: 'adalaj', label: 'Adalaj, Gandhinagar', hold: 80 },
  { photo: 'champaner', label: 'Champaner, Gujarat', hold: 70 },
  { photo: 'ellora', label: 'Ellora, Maharashtra', hold: 65 },
  { photo: 'cst', label: 'CSMT, Mumbai', hold: 70 },
  { photo: 'unity', label: 'Statue of Unity, Gujarat', hold: 85 },
  { photo: 'gateway', label: 'Gateway of India, Mumbai', hold: 120 },
  { photo: 'marineEvening', label: 'Marine Drive, Mumbai', hold: 210 },
  { photo: 'mumbaiNight', label: 'Marine Lines, Mumbai', hold: 0 },
];
const LAST = REEL.length - 1;
/** The hero's first photo, at the size the hero loads it, so it is cached when the intro ends. */
const HERO = sized(PHOTOS.mumbaiNight.src, 1920);
/** Never hold the page longer than this waiting for the hero photo. */
const MAX_WAIT = 3600;
/** Slow-fast-slow, like a speed ramp in a video edit. */
const RAMP = [0.86, 0, 0.07, 1] as const;

function src(i: number): string {
  const step = REEL[i];
  return !step || i === LAST ? HERO : sized(PHOTOS[step.photo].src, 1280);
}

/** The wide card, as clip-path insets from the edges of the screen. */
function cardInsets(): { x: number; y: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const phone = vw < 700;
  // 16:9 (4:3 on phones) when there is room; on short screens it gets wider, up to 2.4:1,
  // rather than smaller.
  let w = Math.min(vw * (phone ? 0.9 : 0.8), 1440);
  const h = Math.min(w / (phone ? 4 / 3 : 16 / 9), vh * (phone ? 0.5 : 0.62));
  w = Math.min(w, h * 2.4);
  return { x: (vw - w) / 2, y: (vh - h) / 2 };
}

/**
 * Opening: a wide photo flashes through places across Gujarat and Maharashtra, speeding up and then
 * slowing down onto Marine Drive at night, while the counter runs to 100. That photo then opens
 * out to fill the screen and becomes the first frame of the page.
 */
export function Loader({ onDone }: { onDone: () => void }) {
  /** The photo the reel has reached, and the latest loaded photo at or before it (shown). */
  const [frame, setFrame] = useState(0);
  const [loaded, setLoaded] = useState<boolean[]>(() => REEL.map(() => false));
  const [count, setCount] = useState(0);
  const [phase, setPhase] = useState<'reel' | 'open' | 'gone'>('reel');
  const done = useRef(onDone);
  done.current = onDone;

  // 0 = the card at its smallest, 1 = the wide card, 2 = the full screen.
  const open = useMotionValue(0);
  const insets = useRef<{ x: number; y: number } | null>(null);
  const [measured, setMeasured] = useState(false);
  /**
   * The card's distance from the sides and from the top and bottom of the screen. The photos
   * fill the card itself, so each one keeps its own framing, and the card becomes the screen.
   */
  const edge = (v: number, axis: 'x' | 'y'): number => {
    if (!insets.current || typeof window === 'undefined') return 0;
    const inset = insets.current[axis];
    const half = (axis === 'x' ? window.innerWidth : window.innerHeight) / 2;
    // Arriving: a smaller copy of the card, centred, growing to full card size.
    if (v <= 1) return half - (half - inset) / (1 + (1 - v) * 0.35);
    // Opening: the card's edges run out to the edges of the screen.
    return inset * (2 - v);
  };
  const left = useTransform(open, (v) => edge(v, 'x'));
  const top = useTransform(open, (v) => edge(v, 'y'));
  const radius = useTransform(open, (v) => (v <= 1 ? 18 : 18 * (2 - v)));
  const imgScale = useTransform(open, [0, 1, 2], [1.14, 1.04, 1]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      done.current();
      return;
    }
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    // The intro hands off to the top of the page, so a reload starts there too.
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    insets.current = cardInsets();
    setMeasured(true);
    const onResize = () => {
      insets.current = cardInsets();
      open.set(open.get());
    };
    window.addEventListener('resize', onResize);

    // Load and decode every photo up front, so the fast part never waits on the network.
    let heroReady = false;
    REEL.forEach((_, i) => {
      const img = new Image();
      img.src = src(i);
      img
        .decode()
        .then(() => setLoaded((l) => l.map((v, j) => (j === i ? true : v))))
        .catch(() => undefined)
        .finally(() => {
          if (i === LAST) heroReady = true;
        });
    });

    const total = REEL.reduce((s, r) => s + r.hold, 0);
    const start = performance.now();
    const timers: ReturnType<typeof setTimeout>[] = [];
    let raf = 0;
    let at = 0;
    REEL.forEach((r, i) => {
      if (i === 0) return;
      at += REEL[i - 1]?.hold ?? 0;
      timers.push(setTimeout(() => setFrame(i), at));
    });

    // The card grows in with the same ramp while the photos run.
    const grow = animate(open, 1, { duration: total / 1000, ease: RAMP });

    const tick = (now: number) => {
      const elapsed = now - start;
      const reelDone = elapsed >= total;
      setCount(Math.min(reelDone ? (heroReady ? 100 : 99) : 99, (elapsed / total) * 100));
      if (reelDone && (heroReady || elapsed > MAX_WAIT)) {
        setCount(100);
        setPhase('open');
        root.style.overflow = '';
        animate(open, 2, { duration: 1.15, ease: RAMP, delay: 0.12 }).then(() => setPhase('gone'));
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      grow.stop();
      window.removeEventListener('resize', onResize);
      root.style.overflow = '';
    };
  }, [open]);

  // A photo that has not arrived yet is skipped: the last one that has stays up.
  let shown = -1;
  for (let i = frame; i >= 0; i--) {
    if (loaded[i]) {
      shown = i;
      break;
    }
  }
  const label = REEL[Math.max(0, shown)]?.label ?? '';

  return (
    <motion.div
      className={styles.loader}
      aria-hidden="true"
      animate={{ opacity: phase === 'gone' ? 0 : 1 }}
      transition={{ duration: 0.35 }}
      onAnimationComplete={() => {
        if (phase === 'gone') done.current();
      }}
      style={{ pointerEvents: phase === 'reel' ? 'auto' : 'none' }}
    >
      <motion.div
        className={styles.loaderCard}
        style={{
          top,
          bottom: top,
          left,
          right: left,
          borderRadius: radius,
          visibility: measured ? 'visible' : 'hidden',
        }}
      >
        {/* Every photo is mounted at once and only the current one is visible: no reloads. */}
        <motion.div
          className={styles.loaderPhotos}
          style={{ scale: imgScale }}
          initial={{ opacity: 0 }}
          animate={{ opacity: shown >= 0 ? 1 : 0 }}
          transition={{ duration: 0.5 }}
        >
          {REEL.map((s, i) => (
            <img
              key={s.photo}
              src={src(i)}
              alt=""
              decoding="sync"
              style={{ opacity: i === shown ? 1 : 0, objectPosition: s.focus }}
            />
          ))}
        </motion.div>
      </motion.div>

      <motion.div
        className={styles.loaderChrome}
        animate={{ opacity: phase === 'reel' ? 1 : 0 }}
        transition={{ duration: 0.3 }}
      >
        <span className={styles.loaderBrand}>Bheed</span>
        <span className={styles.loaderTag}>Go when it’s quiet.</span>
        <span className={styles.loaderPlace}>
          <b>{label}</b>
          <i>
            {String(Math.max(0, shown) + 1).padStart(2, '0')} /{' '}
            {String(REEL.length).padStart(2, '0')}
          </i>
        </span>
        <span className={styles.loaderCount}>
          {Math.round(count)}
          <sup>%</sup>
        </span>
        <span className={styles.loaderBar}>
          <i style={{ transform: `scaleX(${count / 100})` }} />
        </span>
      </motion.div>
    </motion.div>
  );
}

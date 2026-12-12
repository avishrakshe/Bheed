'use client';

import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { PHOTOS, sized, type PhotoKey } from '../photos';
import styles from '../site.module.css';

/**
 * The photos the intro flashes through, ending on the hero's first photo so the hand-off has
 * no cut. Each is held for its own time: slow, then a blur of places, then slow again.
 */
const REEL: { photo: PhotoKey; hold: number }[] = [
  { photo: 'gir', hold: 420 },
  { photo: 'rann', hold: 320 },
  { photo: 'raniKiVav', hold: 230 },
  { photo: 'dwarka', hold: 160 },
  { photo: 'somnath', hold: 110 },
  { photo: 'adalaj', hold: 80 },
  { photo: 'champaner', hold: 70 },
  { photo: 'saputara', hold: 70 },
  { photo: 'unity', hold: 80 },
  { photo: 'gateway', hold: 120 },
  { photo: 'marineEvening', hold: 210 },
  { photo: 'mumbaiNight', hold: 0 },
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
 * Opening: a wide photo flashes through places across Gujarat and Mumbai, speeding up and then
 * slowing down onto Marine Drive at night, while the counter runs to 100. That photo then opens
 * out to fill the screen and becomes the first frame of the page.
 */
export function Loader({ onDone }: { onDone: () => void }) {
  const [frame, setFrame] = useState(0);
  const [count, setCount] = useState(0);
  const [phase, setPhase] = useState<'reel' | 'open' | 'gone'>('reel');
  const done = useRef(onDone);
  done.current = onDone;

  // 0 = the card at its smallest, 1 = the wide card, 2 = the full screen.
  const open = useMotionValue(0);
  const insets = useRef<{ x: number; y: number } | null>(null);
  const clipPath = useTransform(open, (v) => {
    // Nothing shows until the card has been measured (and never on the server).
    if (!insets.current || typeof window === 'undefined') return 'inset(50% 50%)';
    const { x, y } = insets.current;
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    let ix: number;
    let iy: number;
    if (v <= 1) {
      // Arriving: a smaller copy of the wide card, centred, growing to full card size.
      const k = 1 + (1 - v) * 0.35;
      ix = cx - (cx - x) / k;
      iy = cy - (cy - y) / k;
    } else {
      // Opening: the card's edges run out to the edges of the screen.
      ix = x * (2 - v);
      iy = y * (2 - v);
    }
    const r = v <= 1 ? 18 : 18 * (2 - v);
    return `inset(${iy.toFixed(1)}px ${ix.toFixed(1)}px round ${r.toFixed(1)}px)`;
  });
  const imgScale = useTransform(open, [0, 1, 2], [1.28, 1.12, 1]);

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
    const onResize = () => {
      insets.current = cardInsets();
      open.set(open.get());
    };
    window.addEventListener('resize', onResize);

    let heroReady = false;
    REEL.forEach((_, i) => {
      const img = new Image();
      if (i === LAST) img.onload = img.onerror = () => (heroReady = true);
      img.src = src(i);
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

  const step = REEL[frame] ?? REEL[LAST];
  const photo = PHOTOS[step?.photo ?? 'mumbaiNight'];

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
      <motion.div className={styles.loaderCard} style={{ clipPath }}>
        <motion.img
          key={frame}
          src={src(frame)}
          alt=""
          style={{ scale: imgScale }}
          initial={{ opacity: frame === 0 ? 0 : 1 }}
          animate={{ opacity: 1 }}
          transition={{ duration: frame === 0 ? 0.5 : 0 }}
        />
      </motion.div>

      <motion.div
        className={styles.loaderChrome}
        animate={{ opacity: phase === 'reel' ? 1 : 0 }}
        transition={{ duration: 0.3 }}
      >
        <span className={styles.loaderBrand}>Bheed</span>
        <span className={styles.loaderTag}>Go when it’s quiet.</span>
        <span className={styles.loaderPlace}>
          <b>{photo.where}</b>
          <i>
            {String(frame + 1).padStart(2, '0')} / {String(REEL.length).padStart(2, '0')}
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

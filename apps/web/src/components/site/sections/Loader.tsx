'use client';

/* eslint-disable @next/next/no-img-element -- remote Wikimedia photos in a static export */
import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { PHOTOS, sized } from '../photos';
import styles from '../site.module.css';

const FIRST = sized(PHOTOS.mumbaiNight.src, 1920);

/**
 * Opening screen: a counter runs to 100 while the first photo loads, then the screen lifts away.
 * Never holds the page for more than about two and a half seconds.
 */
export function Loader({ onDone }: { onDone: () => void }) {
  const [count, setCount] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      done.current();
      return;
    }
    const root = document.documentElement;
    root.style.overflow = 'hidden';

    let loaded = false;
    const img = new Image();
    img.onload = img.onerror = () => {
      loaded = true;
    };
    img.src = FIRST;

    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      // Run to 90 in 1.4 s, then wait for the photo (up to 2.4 s) before finishing.
      const target = loaded || elapsed > 2400 ? 100 : Math.min(90, (elapsed / 1400) * 90);
      setCount((c) => {
        const next = c + Math.max(0.6, (target - c) * 0.12);
        return Math.min(target, next);
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      root.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    if (count >= 100 && !leaving) {
      document.documentElement.style.overflow = '';
      const id = setTimeout(() => setLeaving(true), 150);
      return () => clearTimeout(id);
    }
  }, [count, leaving]);

  return (
    <motion.div
      className={styles.loader}
      aria-hidden="true"
      initial={{ y: 0 }}
      animate={{ y: leaving ? '-100%' : 0 }}
      transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
      onAnimationComplete={() => {
        if (leaving) done.current();
      }}
    >
      <span className={styles.loaderBrand}>Bheed</span>
      <span className={styles.loaderTag}>Go when it’s quiet.</span>
      <motion.div
        className={styles.loaderCard}
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        <img src={sized(PHOTOS.mumbaiNight.src, 960)} alt="" />
      </motion.div>
      <span className={styles.loaderBar}>
        <i style={{ transform: `scaleX(${count / 100})` }} />
      </span>
      <span className={styles.loaderCount}>
        {Math.round(count)}
        <sup>%</sup>
      </span>
    </motion.div>
  );
}

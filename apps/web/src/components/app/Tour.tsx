'use client';

import { motion } from 'framer-motion';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useI18n, type MessageKey } from '@/lib/i18n';
import styles from './app.module.css';
import { spring } from './motion';

const SEEN_KEY = 'bheed.onboarded';
const DUE_KEY = 'bheed.tour';

export type TourTab = 'explore' | 'plan' | 'map' | 'hidden' | 'more';

interface Stop {
  /** The data-tour value of the thing to light up. */
  target: string;
  /** The tab on screen behind it, so the words and the screen match. */
  tab: TourTab;
  title: MessageKey;
  body: MessageKey;
}

const STOPS: readonly [Stop, ...Stop[]] = [
  { target: 'explore', tab: 'explore', title: 'nav.explore', body: 'tour.explore' },
  { target: 'city', tab: 'explore', title: 'explore.changeCity', body: 'tour.city' },
  { target: 'plan', tab: 'plan', title: 'nav.plan', body: 'tour.plan' },
  { target: 'map', tab: 'map', title: 'nav.map', body: 'tour.map' },
  { target: 'hidden', tab: 'hidden', title: 'nav.hidden', body: 'tour.hidden' },
  { target: 'more', tab: 'more', title: 'nav.more', body: 'tour.more' },
];

/** Space between the lit control and the edge of its light. */
const PAD = 5;
/** The header shrinks as the page scrolls (.header), so the light is placed again after that. */
const SETTLE_MS = 350;

/** True on the first visit, until the tour is finished or skipped. */
export function needsTour(): boolean {
  try {
    // "due" is a tour left half-way in version 1.6.0, which kept it apart from its intro cards.
    return localStorage.getItem(SEEN_KEY) !== '1' || localStorage.getItem(DUE_KEY) === 'due';
  } catch {
    return false;
  }
}

export function markTourSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
    localStorage.removeItem(DUE_KEY);
  } catch {
    // Private mode: there is nowhere to remember it.
  }
}

type Box = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * First-time tour of the app: one control at a time is lit up on its own screen, with a few words
 * about it, OK for the next one and Skip to leave.
 */
export function Tour({ onTab, onDone }: { onTab: (tab: TourTab) => void; onDone: () => void }) {
  const { t } = useI18n();
  const [step, setStep] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const stop = STOPS[step] ?? STOPS[0];
  const last = step === STOPS.length - 1;

  useLayoutEffect(() => {
    const place = () => {
      const el = document.querySelector(`[data-tour="${stop.target}"]`);
      if (!el) return;
      const r = el.getBoundingClientRect();
      setBox({
        x: r.left - PAD,
        y: r.top - PAD,
        width: r.width + PAD * 2,
        height: r.height + PAD * 2,
      });
    };
    place();
    const timer = window.setTimeout(place, SETTLE_MS);
    // The city's name arrives a moment after a first start and widens its button.
    const el = document.querySelector(`[data-tour="${stop.target}"]`);
    const resize = new ResizeObserver(place);
    if (el) resize.observe(el);
    window.addEventListener('resize', place);
    return () => {
      window.clearTimeout(timer);
      resize.disconnect();
      window.removeEventListener('resize', place);
    };
  }, [stop.target]);

  // The words are read out at every stop.
  useEffect(() => card.current?.focus({ preventScroll: true }), [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDone();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDone]);

  function next() {
    const following = STOPS[step + 1];
    if (!following) return onDone();
    onTab(following.tab);
    setStep(step + 1);
  }

  if (!box) return null;
  // The card sits on the side with room: above the tab bar, below the header.
  const above = box.y > window.innerHeight / 2;
  const middle = box.x + box.width / 2;

  return (
    <motion.div
      className={styles.tour}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <motion.div className={styles.tourLight} initial={box} animate={box} transition={spring} />
      <motion.div
        key={step}
        ref={card}
        className={styles.tourCard}
        style={
          above ? { bottom: window.innerHeight - box.y + 16 } : { top: box.y + box.height + 16 }
        }
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        tabIndex={-1}
        initial={{ opacity: 0, y: above ? 14 : -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        <span className={styles.eyebrow}>
          {step + 1} / {STOPS.length}
        </span>
        <h2 id="tour-title" className={styles.sectionTitle}>
          {t(stop.title)}
        </h2>
        <p id="tour-body" className={styles.tourBody}>
          {t(stop.body)}
        </p>
        <div className={styles.tourButtons}>
          {last ? null : (
            <button type="button" className="btn btn-quiet" onClick={onDone}>
              {t('tour.skip')}
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={next}>
            {t('tour.ok')}
          </button>
        </div>
      </motion.div>
      <motion.span
        className={styles.tourArrow}
        aria-hidden="true"
        initial={false}
        animate={{ x: middle - 8, y: above ? box.y - 25 : box.y + box.height + 9, rotate: 45 }}
        transition={spring}
      />
    </motion.div>
  );
}

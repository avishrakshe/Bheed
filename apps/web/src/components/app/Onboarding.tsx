'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Clapperboard, Clock, Route, Ticket, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useI18n, type MessageKey } from '@/lib/i18n';
import styles from './app.module.css';
import { spring } from './motion';

const KEY = 'bheed.onboarded';

const STEPS: { Icon: LucideIcon; title: MessageKey; body: MessageKey }[] = [
  { Icon: Clock, title: 'onboard.1.title', body: 'onboard.1.body' },
  { Icon: Route, title: 'onboard.2.title', body: 'onboard.2.body' },
  { Icon: Clapperboard, title: 'onboard.3.title', body: 'onboard.3.body' },
  { Icon: Ticket, title: 'onboard.4.title', body: 'onboard.4.body' },
];

/** True on the first visit, until the intro is finished or skipped. */
export function needsOnboarding(): boolean {
  try {
    return localStorage.getItem(KEY) !== '1';
  } catch {
    return false;
  }
}

/** Four short cards that say what Bheed does, shown on first launch and from More. */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const [step, setStep] = useState(0);
  const current = STEPS[Math.min(step, STEPS.length - 1)] as (typeof STEPS)[number];
  const last = step === STEPS.length - 1;

  function finish() {
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      // Private mode: show it again next time, which is harmless.
    }
    onDone();
  }

  return (
    <motion.div
      className={styles.onboard}
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboard-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className={styles.onboardCard}
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        transition={spring}
      >
        <button type="button" className={`btn btn-quiet ${styles.onboardSkip}`} onClick={finish}>
          {t('onboard.skip')}
        </button>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            style={{ display: 'grid', gap: 14, gridRow: '1 / 4', alignContent: 'start' }}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.22 }}
          >
            <p className={styles.onboardIcon} aria-hidden="true">
              <current.Icon size={36} strokeWidth={1.6} />
            </p>
            <h1 id="onboard-title" className={styles.onboardTitle}>
              {t(current.title)}
            </h1>
            <p className={styles.onboardBody}>{t(current.body)}</p>
          </motion.div>
        </AnimatePresence>
        <div className={styles.onboardDots} aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s.title} className={i === step ? styles.onboardDotOn : undefined} />
          ))}
        </div>
        <button
          type="button"
          className={`btn btn-primary ${styles.submit}`}
          onClick={() => (last ? finish() : setStep(step + 1))}
        >
          {last ? t('onboard.start') : t('onboard.next')}
        </button>
      </motion.div>
    </motion.div>
  );
}

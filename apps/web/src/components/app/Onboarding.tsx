'use client';

import { useState } from 'react';
import { useI18n, type MessageKey } from '@/lib/i18n';
import styles from './app.module.css';

const KEY = 'bheed.onboarded';

const STEPS: { icon: string; title: MessageKey; body: MessageKey }[] = [
  { icon: '👥', title: 'onboard.1.title', body: 'onboard.1.body' },
  { icon: '🚆🚌🚲', title: 'onboard.2.title', body: 'onboard.2.body' },
  { icon: '🗺️', title: 'onboard.3.title', body: 'onboard.3.body' },
  { icon: '🎟️', title: 'onboard.4.title', body: 'onboard.4.body' },
];

/** True on the first visit, until the intro is finished or skipped. */
export function needsOnboarding(): boolean {
  try {
    return localStorage.getItem(KEY) !== '1';
  } catch {
    return false;
  }
}

/** Four short cards that say what Bheed does, shown on first launch and from Settings. */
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
    <div className={styles.onboard} role="dialog" aria-modal="true" aria-labelledby="onboard-title">
      <div className={styles.onboardCard}>
        <button type="button" className={`btn btn-quiet ${styles.onboardSkip}`} onClick={finish}>
          {t('onboard.skip')}
        </button>
        <p className={styles.onboardIcon} aria-hidden="true">
          {current.icon}
        </p>
        <h1 id="onboard-title" className={styles.onboardTitle}>
          {t(current.title)}
        </h1>
        <p className={styles.onboardBody}>{t(current.body)}</p>
        <div className={styles.onboardDots} aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s.title} className={i === step ? styles.onboardDotOn : undefined} />
          ))}
        </div>
        <button
          type="button"
          className={`btn btn-red ${styles.submit}`}
          onClick={() => (last ? finish() : setStep(step + 1))}
        >
          {last ? t('onboard.start') : t('onboard.next')}
        </button>
      </div>
    </div>
  );
}

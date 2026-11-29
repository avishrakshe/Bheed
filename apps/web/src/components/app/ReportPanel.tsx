'use client';

import type { ReportLevel } from '@bheed/core';
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { api, ApiError, type PlacesResponse } from '@/lib/api';
import { deviceId } from '@/lib/device';
import { useI18n, type MessageKey } from '@/lib/i18n';
import styles from './app.module.css';

const LEVELS: { id: ReportLevel; key: MessageKey; tone: string }[] = [
  { id: 'seat', key: 'report.seat', tone: styles.reportSeat ?? '' },
  { id: 'standing', key: 'report.standing', tone: styles.reportStanding ?? '' },
  { id: 'packed', key: 'report.packed', tone: styles.reportPacked ?? '' },
];

type Toast = { kind: 'ok' | 'info' | 'error'; text: string } | null;

/** One-tap crowd report for the current half hour. */
export function ReportPanel({
  places,
  preferredId,
}: {
  places: PlacesResponse;
  preferredId?: string;
}) {
  const { t } = useI18n();
  const [target, setTarget] = useState(
    preferredId ??
      places.corridors.find((c) => c.mode !== 'road')?.id ??
      places.places[0]?.id ??
      '',
  );
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function send(level: ReportLevel) {
    if (!target) return;
    navigator.vibrate?.(15);
    setBusy(true);
    try {
      await api.report({ deviceId: deviceId(), id: target, level });
      setToast({ kind: 'ok', text: t('report.thanks') });
    } catch (error) {
      setToast(
        error instanceof ApiError && error.status === 409
          ? { kind: 'info', text: t('report.already') }
          : { kind: 'error', text: error instanceof Error ? error.message : t('state.error') },
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.report} aria-labelledby="report-title">
      <h1 id="report-title" className={styles.screenTitle}>
        {t('report.title')}
      </h1>
      <div className={styles.field}>
        <label htmlFor="report-target">{t('report.where')}</label>
        <select id="report-target" value={target} onChange={(e) => setTarget(e.target.value)}>
          <optgroup label={t('report.transit')}>
            {places.corridors
              .filter((c) => c.mode !== 'road')
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </optgroup>
          <optgroup label={t('report.places')}>
            {places.places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </optgroup>
        </select>
      </div>
      <div className={styles.reportButtons}>
        {LEVELS.map((level) => (
          <motion.button
            key={level.id}
            type="button"
            className={`${styles.reportBtn} ${level.tone}`}
            whileTap={{ scale: 0.95, y: 4 }}
            onClick={() => send(level.id)}
            disabled={busy || !target}
          >
            {t(level.key)}
          </motion.button>
        ))}
      </div>
      <p className={styles.hint}>{t('report.note')}</p>
      <div className={styles.toastSlot} role="status" aria-live="polite">
        {toast ? (
          <motion.p
            key={toast.text}
            className={`${styles.toast} ${styles[`toast_${toast.kind}`]}`}
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
          >
            {toast.text}
          </motion.p>
        ) : null}
      </div>
    </section>
  );
}

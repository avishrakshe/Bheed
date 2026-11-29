'use client';

import { slotDate, slotKeyAt } from '@bheed/core';
import { useState } from 'react';
import { ErrorState, Loading } from '@/components/ui/States';
import { api, type ForecastResponse } from '@/lib/api';
import { barHeight, LEVEL_COLOR, pct, timeLabel } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useAsync } from '@/lib/useAsync';
import styles from './app.module.css';

type Slot = ForecastResponse['slots'][number];

/** 48 half-hour bars in the crowd colours, with a "now" marker. Each bar is a button. */
export function DayTimeline({
  id,
  name,
  date,
  highlight,
}: {
  id: string;
  name: string;
  date: string;
  highlight?: string;
}) {
  const { t } = useI18n();
  const { state, retry } = useAsync(() => api.forecast(id, date), [id, date]);
  const now = slotKeyAt(new Date());
  const [selected, setSelected] = useState<string | null>(highlight ?? null);

  if (state.status === 'loading' || state.status === 'idle')
    return <Loading label={t('state.loading')} lines={2} />;
  if (state.status === 'error')
    return (
      <ErrorState message={state.error.message} retryLabel={t('state.retry')} onRetry={retry} />
    );

  const slots = state.data.slots;
  const active: Slot | undefined =
    slots.find((s) => s.slot === (selected ?? highlight ?? now)) ?? slots[36];
  const describe = (s: Slot) =>
    t('timeline.detail', {
      time: timeLabel(s.slot),
      level: t(`level.${s.level}`),
      pct: pct(s.occ),
    });

  return (
    <section className={styles.timeline} aria-labelledby="timeline-title">
      <h2 id="timeline-title" className={styles.sectionTitle}>
        {t('timeline.title', { place: name })}
      </h2>
      <div className={styles.bars} role="group" aria-label={t('timeline.hint')}>
        {slots.map((s) => {
          const isNow = s.slot === now && slotDate(now) === date;
          return (
            <button
              key={s.slot}
              type="button"
              className={`${styles.bar} ${s.slot === active?.slot ? styles.barActive : ''} ${s.slot === highlight ? styles.barHighlight : ''}`}
              onClick={() => setSelected(s.slot)}
              aria-label={describe(s)}
              aria-pressed={s.slot === active?.slot}
            >
              <span
                className={styles.barFill}
                style={{ height: barHeight(s.occ), background: LEVEL_COLOR[s.level] }}
              />
              {isNow ? <span className={styles.nowMarker}>{t('timeline.now')}</span> : null}
            </button>
          );
        })}
      </div>
      <div className={`${styles.axis} mono`} aria-hidden="true">
        <span>12 AM</span>
        <span>6 AM</span>
        <span>12 PM</span>
        <span>6 PM</span>
        <span>12 AM</span>
      </div>
      {active ? (
        <p className={styles.timelineDetail} aria-live="polite">
          {describe(active)}
          {active.reports > 0 ? ` · ${t('timeline.reports', { n: active.reports })}` : ''}
        </p>
      ) : null}
    </section>
  );
}

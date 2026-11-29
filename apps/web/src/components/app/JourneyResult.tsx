'use client';

import { slotDate } from '@bheed/core';
import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { CrowdChip } from '@/components/ui/CrowdChip';
import { Ticket } from '@/components/ui/Ticket';
import { api, ApiError, type JourneyResponse, type OptionView } from '@/lib/api';
import { deviceId } from '@/lib/device';
import { arrivalLabel, duration, pct, timeLabel } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import styles from './app.module.css';
import { DayTimeline } from './DayTimeline';

type GoingState = 'idle' | 'saving' | 'done' | 'already' | 'error';

function ModeCard({ option }: { option: OptionView }) {
  const { t } = useI18n();
  return (
    <li className={styles.modeCard}>
      <div className={styles.modeHead}>
        <h3>{t(`mode.${option.mode}`)}</h3>
        <span className="mono">{duration(option.totalMins)}</span>
      </div>
      <p className={styles.modeLine}>{option.corridorName}</p>
      {option.boardStop && option.alightStop ? (
        <p className={styles.modeLine}>
          {t('ticket.board', { from: option.boardStop, to: option.alightStop })}
        </p>
      ) : null}
      <div className={styles.modeChips}>
        <span className={styles.modeChipLabel}>
          {t(option.mode === 'road' ? 'option.traffic' : 'option.crowdOnBoard')}
        </span>
        <CrowdChip level={option.originLevel} label={t(`level.${option.originLevel}`)} />
        <span className={styles.modeChipLabel}>{t('option.crowdThere')}</span>
        <CrowdChip level={option.destinationLevel} label={pct(option.destinationCrowd)} />
      </div>
      <p className={`${styles.modeLine} mono`}>
        {option.delayMins > 1 ? t('option.delay', { mins: option.delayMins }) : t('option.noDelay')}
      </p>
      {option.reasons.length > 0 ? (
        <ul className={styles.reasons}>
          {option.reasons.map((r) => (
            <li key={r}>{t(`reason.${r}`)}</li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function JourneyResult({ result, onBack }: { result: JourneyResponse; onBack: () => void }) {
  const { t } = useI18n();
  const [showTimes, setShowTimes] = useState(false);
  const [going, setGoing] = useState<GoingState>('idle');
  const { destination, suggestion, modes } = result;
  const arrival = destination.onArrival;

  async function imGoing() {
    if (!suggestion) return;
    setGoing('saving');
    try {
      const device = deviceId();
      await api.plan({ deviceId: device, id: destination.id, slot: suggestion.arrive });
      await api
        .plan({ deviceId: device, id: suggestion.corridorId, slot: suggestion.depart })
        .catch(() => undefined);
      setGoing('done');
      navigator.vibrate?.(20);
    } catch (error) {
      setGoing(error instanceof ApiError && error.status === 409 ? 'already' : 'error');
    }
  }

  return (
    <div className={styles.result}>
      <button type="button" className={`btn btn-quiet ${styles.back}`} onClick={onBack}>
        ← {t('result.back')}
      </button>

      <section className={styles.destCard} aria-labelledby="dest-title">
        <p className={styles.eyebrow}>{t('result.whenYouArrive')}</p>
        <h1 id="dest-title" className={styles.destTitle}>
          {t('result.destination', { place: destination.name })}
        </h1>
        {arrival ? (
          <div className={styles.destStats}>
            <CrowdChip
              level={arrival.level}
              label={t(`level.${arrival.level}`)}
              detail={pct(arrival.occ)}
            />
            <span className={styles.confidence}>{t(`confidence.${arrival.confidence}`)}</span>
            <span className="mono">{timeLabel(arrival.slot)}</span>
          </div>
        ) : null}
        {destination.badge ? (
          <p
            className={`${styles.badge} ${destination.badge === 'quieter' ? styles.badgeQuiet : styles.badgeBusy}`}
          >
            {t(`badge.${destination.badge}`)}
          </p>
        ) : null}
      </section>

      {suggestion ? (
        <section aria-labelledby="suggestion-title" className={styles.suggestion}>
          <h2 id="suggestion-title" className={styles.sectionTitle}>
            {t('result.suggestion')}
          </h2>
          <Ticket
            tone="yellow"
            eyebrow={`Bheed · ${t(`mode.${suggestion.mode}`)}`}
            title={
              <>
                {t('ticket.leave', { time: timeLabel(suggestion.depart) })} ·{' '}
                {t(`mode.${suggestion.mode}`)}
              </>
            }
            rows={[
              {
                label: t(suggestion.mode === 'road' ? 'option.traffic' : 'option.crowdOnBoard'),
                value: t(`level.${suggestion.originLevel}`),
              },
              {
                label: t('option.crowdThere'),
                value: t('ticket.full', {
                  place: destination.name,
                  pct: pct(suggestion.destinationCrowd),
                }),
              },
              {
                label: t('label.reach'),
                value: arrivalLabel(suggestion.depart, suggestion.totalMins),
              },
              { label: t('label.doorToDoor'), value: duration(suggestion.totalMins) },
            ]}
            stub={timeLabel(suggestion.depart)}
            footer={
              result.lessCrowdedPct && result.lessCrowdedPct >= 5 ? (
                <p className={styles.lessCrowded}>
                  {t('ticket.lessCrowded', { pct: result.lessCrowdedPct })}
                </p>
              ) : null
            }
          />
          <p className={styles.hint}>{t('result.why')}</p>
          <div className={styles.actions}>
            <button
              type="button"
              className="btn btn-red"
              onClick={imGoing}
              disabled={
                !result.recorded || going === 'saving' || going === 'done' || going === 'already'
              }
            >
              {going === 'done' || going === 'already' ? '✓ ' : ''}
              {t('result.going')}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setShowTimes((v) => !v)}
              aria-expanded={showTimes}
            >
              {showTimes ? t('result.hideTimes') : t('result.otherTimes')}
            </button>
          </div>
          <p className={styles.status} role="status" aria-live="polite">
            {going === 'done' ? t('result.goingDone') : null}
            {going === 'already' ? t('result.goingAlready') : null}
            {going === 'error' ? t('state.error') : null}
            {!result.recorded ? t('result.readOnly') : null}
          </p>
          <AnimatePresence initial={false}>
            {showTimes ? (
              <motion.ol
                className={styles.times}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                {result.options.map((o) => (
                  <li key={o.id} className={o.id === suggestion.id ? styles.timePicked : undefined}>
                    <span className="mono">{timeLabel(o.depart)}</span>
                    <span>{t(`mode.${o.mode}`)}</span>
                    <CrowdChip level={o.originLevel} label={t(`level.${o.originLevel}`)} />
                    <span className="mono">{duration(o.totalMins)}</span>
                  </li>
                ))}
              </motion.ol>
            ) : null}
          </AnimatePresence>
        </section>
      ) : (
        <p className={styles.warn}>{t('result.none')}</p>
      )}

      {modes.length > 0 ? (
        <section aria-labelledby="modes-title">
          <h2 id="modes-title" className={styles.sectionTitle}>
            {t('result.modes', {
              time: timeLabel(result.baseline?.depart ?? result.query.desired),
            })}
          </h2>
          <ul className={styles.modes}>
            {modes.map((option) => (
              <ModeCard key={option.id} option={option} />
            ))}
          </ul>
        </section>
      ) : null}

      <DayTimeline
        id={destination.id}
        name={destination.name}
        date={slotDate(suggestion?.arrive ?? result.query.desired)}
        highlight={suggestion?.arrive}
      />

      <ul className={styles.notes}>
        <li>{result.traffic === 'live' ? t('result.liveTraffic') : t('result.typicalTraffic')}</li>
        <li>{t('result.seeded')}</li>
      </ul>
    </div>
  );
}

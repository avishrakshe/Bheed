'use client';

import { slotDate } from '@bheed/core';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, CalendarDays, Check, CloudRain } from 'lucide-react';
import { useState } from 'react';
import { CrowdChip } from '@/components/ui/CrowdChip';
import { Ticket } from '@/components/ui/Ticket';
import { api, ApiError, type JourneyResponse, type OptionView } from '@/lib/api';
import { deviceId } from '@/lib/device';
import { handoffsFor, type Trip } from '@/lib/handoff';
import { arrivalLabel, duration, pct, timeLabel } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { crowdLabelKey, levelLabelKey } from '@/lib/modes';
import styles from './app.module.css';
import { DayTimeline } from './DayTimeline';
import { HandoffLinks } from './Handoff';
import { ModeIcon } from './icons';
import { reveal, revealAt } from './motion';

type GoingState = 'idle' | 'saving' | 'done' | 'already' | 'error';

/** One-glance answer: is this a good time, and what should I do about it? */
function Verdict({ result }: { result: JourneyResponse }) {
  const { t } = useI18n();
  const { destination, suggestion, weather, lessCrowdedPct } = result;
  const level = destination.atDesired?.level ?? destination.onArrival?.level;
  if (!level) return null;
  const place = destination.name;
  let tone: 'quiet' | 'busy' | 'packed' = 'busy';
  let title: string;
  let body: string;
  if (level === 'seats_likely') {
    tone = 'quiet';
    title = t('verdict.quiet.title');
    body = t('verdict.quiet.body', { place });
  } else if (level === 'standing_room') {
    title = t('verdict.busy.title');
    body = t('verdict.busy.body', { place });
  } else {
    tone = 'packed';
    title = t('verdict.packed.title');
    body =
      suggestion && lessCrowdedPct !== null && lessCrowdedPct >= 5
        ? t('verdict.packed.body', {
            place,
            time: timeLabel(suggestion.depart),
            pct: lessCrowdedPct,
          })
        : t('verdict.packed.noAlt', { place });
  }
  return (
    <section
      className={`${styles.verdict} ${styles[`verdict_${tone}`]}`}
      aria-labelledby="verdict-title"
    >
      <h2 id="verdict-title" className={styles.verdictTitle}>
        {title}
      </h2>
      <p>{body}</p>
      {weather.rainMmPerHour >= 0.3 ? (
        <p className={styles.verdictNote}>
          <CloudRain size={16} strokeWidth={1.9} aria-hidden="true" />
          {t('verdict.rain', { mm: weather.rainMmPerHour })}
        </p>
      ) : null}
      {weather.holiday ? (
        <p className={styles.verdictNote}>
          <CalendarDays size={16} strokeWidth={1.9} aria-hidden="true" />
          {t('verdict.holiday')}
        </p>
      ) : null}
    </section>
  );
}

function ModeCard({ option, i, trip }: { option: OptionView; i: number; trip: Trip | null }) {
  const { t } = useI18n();
  const onFoot = option.mode === 'walk' || option.mode === 'cycle';
  return (
    <motion.li className={styles.modeCard} {...revealAt(i)}>
      <div className={styles.modeHead}>
        <h3>
          <span className={styles.modeIcon} aria-hidden="true">
            <ModeIcon mode={option.mode} size={20} />
          </span>
          {t(`mode.${option.mode}`)}
        </h3>
        <span className="mono">{duration(option.totalMins)}</span>
      </div>
      {onFoot ? null : <p className={styles.modeLine}>{option.corridorName}</p>}
      {option.boardStop && option.alightStop ? (
        <p className={styles.modeLine}>
          {t('ticket.board', { from: option.boardStop, to: option.alightStop })}
        </p>
      ) : null}
      <div className={styles.modeChips}>
        <span className={styles.modeChipLabel}>{t(crowdLabelKey(option.mode))}</span>
        <CrowdChip
          level={option.originLevel}
          label={t(levelLabelKey(option.mode, option.originLevel))}
        />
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
      {trip ? (
        <HandoffLinks mode={option.mode} trip={trip} boardStop={option.boardStop} tone="plain" />
      ) : null}
    </motion.li>
  );
}

export function JourneyResult({
  result,
  trip,
  onBack,
}: {
  result: JourneyResponse;
  /** Where the trip runs from and to, for handing it off to Uber, Chalo or Where Is My Train. */
  trip: Trip | null;
  onBack: () => void;
}) {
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
        <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" /> {t('result.back')}
      </button>

      <Verdict result={result} />

      <motion.section
        className={styles.destCard}
        aria-labelledby="dest-title"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
      >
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
            <span className="mono">
              {/* The real arrival time; arrival.slot is the half-hour slot it falls in. */}
              {suggestion
                ? arrivalLabel(suggestion.depart, suggestion.totalMins)
                : timeLabel(arrival.slot)}
            </span>
          </div>
        ) : null}
        {destination.badge ? (
          <p
            className={`${styles.badge} ${destination.badge === 'quieter' ? styles.badgeQuiet : styles.badgeBusy}`}
          >
            {t(`badge.${destination.badge}`)}
          </p>
        ) : null}
      </motion.section>

      {suggestion ? (
        <motion.section
          aria-labelledby="suggestion-title"
          className={styles.suggestion}
          {...reveal}
        >
          <h2 id="suggestion-title" className={styles.sectionTitle}>
            {t('result.suggestion')}
          </h2>
          <Ticket
            tone="ink"
            eyebrow={`Bheed · ${t(`mode.${suggestion.mode}`)}`}
            title={
              <>
                {t('ticket.leave', { time: timeLabel(suggestion.depart) })} ·{' '}
                <ModeIcon mode={suggestion.mode} size={22} /> {t(`mode.${suggestion.mode}`)}
              </>
            }
            rows={[
              ...(suggestion.boardStop && suggestion.alightStop
                ? [
                    {
                      label: t('label.board'),
                      value: t('ticket.board', {
                        from: suggestion.boardStop,
                        to: suggestion.alightStop,
                      }),
                    },
                  ]
                : []),
              {
                label: t(crowdLabelKey(suggestion.mode)),
                value: t(levelLabelKey(suggestion.mode, suggestion.originLevel)),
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
              <>
                {result.lessCrowdedPct && result.lessCrowdedPct >= 5 ? (
                  <p className={styles.lessCrowded}>
                    {t('ticket.lessCrowded', { pct: result.lessCrowdedPct })}
                  </p>
                ) : null}
                {trip ? (
                  <HandoffLinks
                    mode={suggestion.mode}
                    trip={trip}
                    boardStop={suggestion.boardStop}
                  />
                ) : null}
              </>
            }
          />
          {trip && handoffsFor(suggestion.mode, trip).length > 0 ? (
            <p className={styles.hint}>{t('handoff.note')}</p>
          ) : null}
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
              {going === 'done' || going === 'already' ? (
                <Check size={18} strokeWidth={2.4} aria-hidden="true" />
              ) : null}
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
                    <span>
                      <ModeIcon mode={o.mode} size={16} /> {t(`mode.${o.mode}`)}
                    </span>
                    <CrowdChip
                      level={o.originLevel}
                      label={t(levelLabelKey(o.mode, o.originLevel))}
                    />
                    <span className="mono">{duration(o.totalMins)}</span>
                  </li>
                ))}
              </motion.ol>
            ) : null}
          </AnimatePresence>
        </motion.section>
      ) : (
        <p className={styles.warn}>
          {modes.length === 0 && result.query.modes.every((m) => m === 'walk' || m === 'cycle')
            ? t('result.tooFar', { km: result.distanceKm })
            : t('result.none')}
        </p>
      )}

      {modes.length > 0 ? (
        <section aria-labelledby="modes-title">
          <h2 id="modes-title" className={styles.sectionTitle}>
            {t('result.modes', {
              time: timeLabel(result.baseline?.depart ?? result.query.desired),
            })}
          </h2>
          <ul className={styles.modes}>
            {modes.map((option, i) => (
              <ModeCard key={option.id} option={option} i={i} trip={trip} />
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
        <li>
          {result.traffic === 'live'
            ? t('result.liveTraffic')
            : result.roadsMeasuredAt
              ? t('result.measuredRoads')
              : t('result.typicalTraffic')}
        </li>
        <li>{t('result.seeded')}</li>
      </ul>
    </div>
  );
}

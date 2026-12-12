'use client';

import { slotDate, slotKeyAt } from '@bheed/core';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api, type JourneyResponse } from '@/lib/api';
import { deviceId } from '@/lib/device';
import { arrivalLabel, clockLabel, duration, pct, timeLabel } from '@/lib/format';
import { DICTIONARIES, type MessageKey } from '@/lib/i18n';
import { crowdLabelKey, levelLabelKey } from '@/lib/modes';
import { useAsync } from '@/lib/useAsync';
import styles from '../site.module.css';

/** English is complete (every key), unlike the other dictionaries. */
const EN = DICTIONARIES.en as Record<MessageKey, string>;

const DESTINATIONS = [
  { id: 'juhu-beach', name: 'Juhu Beach' },
  { id: 'marine-drive', name: 'Marine Drive' },
  { id: 'bandstand', name: 'Bandstand, Bandra' },
  { id: 'siddhivinayak', name: 'Siddhivinayak Temple' },
];

interface Origin {
  name: string;
  lat: number;
  lng: number;
}

const ORIGINS: [Origin, ...Origin[]] = [
  { name: 'Andheri', lat: 19.1197, lng: 72.8464 },
  { name: 'Dadar', lat: 19.0183, lng: 72.8436 },
  { name: 'Churchgate', lat: 18.9353, lng: 72.827 },
  { name: 'Ghatkopar', lat: 19.0864, lng: 72.9081 },
];

const TIMES = ['17:00', '18:00', '19:00'];

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; result: JourneyResponse }
  | { status: 'error'; message: string };

function Counter() {
  const { state } = useAsync(() => api.stats(), []);
  if (state.status !== 'success') return <p className={styles.counter}>Connecting to riders…</p>;
  return (
    <p className={styles.counter}>
      <b>{state.data.reports.toLocaleString('en-IN')}</b> reports from riders ·{' '}
      <b>{state.data.plans.toLocaleString('en-IN')}</b> plans made
    </p>
  );
}

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className={styles.choice}>
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <label key={o.value} className={value === o.value ? styles.choiceOn : undefined}>
            <input
              type="radio"
              name={label}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A small version of the app, on the real API, for Mumbai. */
export function Planner() {
  const [destinationId, setDestination] = useState('marine-drive');
  const [origin, setOrigin] = useState('Andheri');
  const [time, setTime] = useState('18:00');
  const [state, setState] = useState<State>({ status: 'idle' });

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const from = ORIGINS.find((o) => o.name === origin) ?? ORIGINS[0];
    const now = slotKeyAt(new Date());
    const wanted = `${slotDate(now)}T${time}`;
    setState({ status: 'loading' });
    try {
      const result = await api.journey({
        deviceId: deviceId(),
        cityId: 'mumbai',
        origin: { lat: from.lat, lng: from.lng },
        destinationId,
        desired: wanted < now ? now : wanted,
        flexMins: 60,
      });
      setState({ status: 'done', result });
    } catch (error) {
      setState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Something went wrong.',
      });
    }
  }

  const result = state.status === 'done' ? state.result : null;
  const s = result?.suggestion;

  return (
    <section id="try" className={`${styles.section} ${styles.dark}`} aria-labelledby="try-title">
      <div className={styles.head}>
        <div>
          <h2 id="try-title" className={styles.title}>
            Ask it yourself.
          </h2>
          <p className={styles.lede}>
            This is the real planner, live on Mumbai’s data. Ask from two phones and compare: you’ll
            often get different answers, on purpose.
          </p>
        </div>
        <Counter />
      </div>

      <div className={styles.planner}>
        <form className={styles.plannerForm} onSubmit={submit}>
          <Choice
            label="Going to"
            value={destinationId}
            options={DESTINATIONS.map((d) => ({ value: d.id, label: d.name }))}
            onChange={setDestination}
          />
          <Choice
            label="From"
            value={origin}
            options={ORIGINS.map((o) => ({ value: o.name, label: o.name }))}
            onChange={setOrigin}
          />
          <Choice
            label="Leaving today around"
            value={time}
            options={TIMES.map((t) => ({
              value: t,
              label: clockLabel(Number(t.slice(0, 2)) * 60),
            }))}
            onChange={setTime}
          />
          <button
            type="submit"
            className={`${styles.btn} ${styles.btnRed}`}
            disabled={state.status === 'loading'}
          >
            {state.status === 'loading' ? 'Finding your hour…' : 'Get my suggestion →'}
          </button>
        </form>

        <div className={styles.plannerResult} aria-live="polite">
          <AnimatePresence mode="wait">
            {state.status === 'idle' || state.status === 'loading' ? (
              <motion.div
                key="idle"
                className={styles.plannerEmpty}
                initial={{ opacity: 0 }}
                animate={{ opacity: state.status === 'loading' ? 0.5 : 1 }}
                exit={{ opacity: 0 }}
              >
                <b>Your answer lands here.</b>
                <span>Pick a place, where you’re starting and a time.</span>
              </motion.div>
            ) : null}
            {state.status === 'error' ? (
              <motion.div
                key="error"
                className={styles.plannerEmpty}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <b>That didn’t work.</b>
                <span>{state.message}</span>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnGhost}`}
                  onClick={() => submit()}
                >
                  Try again
                </button>
              </motion.div>
            ) : null}
            {result && s ? (
              <motion.div
                key={`${s.mode}-${s.depart}`}
                className={styles.answer}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              >
                <span className={styles.answerKicker}>Bheed suggests · {EN[`mode.${s.mode}`]}</span>
                <strong className={styles.answerTime}>Leave {timeLabel(s.depart)}</strong>
                <dl>
                  <div>
                    <dt>{EN[crowdLabelKey(s.mode)]}</dt>
                    <dd>{EN[levelLabelKey(s.mode, s.originLevel)]}</dd>
                  </div>
                  <div>
                    <dt>{result.destination.name}</dt>
                    <dd>{pct(s.destinationCrowd)} full</dd>
                  </div>
                  <div>
                    <dt>Reach</dt>
                    <dd>{arrivalLabel(s.depart, s.totalMins)}</dd>
                  </div>
                  <div>
                    <dt>Door to door</dt>
                    <dd>{duration(s.totalMins)}</dd>
                  </div>
                </dl>
                {result.lessCrowdedPct && result.lessCrowdedPct >= 5 ? (
                  <p className={styles.answerWin}>
                    ~{result.lessCrowdedPct}% less crowded than your time
                  </p>
                ) : null}
                {result.destination.atDesired ? (
                  <p className={styles.answerNote}>
                    At your time instead, {result.destination.name} would be{' '}
                    {EN[`level.${result.destination.atDesired.level}`].toLowerCase()} (
                    {pct(result.destination.atDesired.occ)}).
                  </p>
                ) : null}
                <Link href="/app/" className={`${styles.btn} ${styles.btnGhost}`}>
                  Open the full app →
                </Link>
              </motion.div>
            ) : null}
            {result && !s ? (
              <motion.div
                key="none"
                className={styles.plannerEmpty}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <b>{EN['result.none']}</b>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

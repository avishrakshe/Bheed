'use client';

import { slotDate, slotKeyAt } from '@bheed/core';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { CrowdChip } from '@/components/ui/CrowdChip';
import { ErrorState, Loading } from '@/components/ui/States';
import { Ticket } from '@/components/ui/Ticket';
import { api, type JourneyResponse } from '@/lib/api';
import { deviceId } from '@/lib/device';
import { arrivalLabel, clockLabel, duration, pct, timeLabel } from '@/lib/format';
import { useAsync } from '@/lib/useAsync';
import { DICTIONARIES, type MessageKey } from '@/lib/i18n';
import { crowdLabelKey, levelLabelKey } from '@/lib/modes';
import styles from '../story.module.css';

/** English is complete (every key), unlike the other dictionaries. */
const EN = DICTIONARIES.en as Record<MessageKey, string>;

const DESTINATIONS = [
  { id: 'juhu-beach', name: 'Juhu Beach' },
  { id: 'marine-drive', name: 'Marine Drive' },
  { id: 'bandstand', name: 'Bandstand, Bandra' },
  { id: 'siddhivinayak', name: 'Siddhivinayak Temple' },
];

const ORIGINS = [
  { name: 'Andheri', lat: 19.1197, lng: 72.8464 },
  { name: 'Dadar', lat: 19.0183, lng: 72.8436 },
  { name: 'Churchgate', lat: 18.9353, lng: 72.827 },
  { name: 'Ghatkopar', lat: 19.0864, lng: 72.9081 },
];

const TIMES = ['17:00', '18:00', '19:00'];

function LiveCounter() {
  const { state } = useAsync(() => api.stats(), []);
  if (state.status !== 'success') return <p className={styles.counter}>Connecting to riders…</p>;
  const { reports, plans } = state.data;
  return (
    <p className={styles.counter}>
      <strong className="mono">{reports.toLocaleString('en-IN')}</strong> reports from riders so far
      · <strong className="mono">{plans.toLocaleString('en-IN')}</strong> plans made
    </p>
  );
}

/** Chapter 7. A small version of the app, on the real API. */
export function TryIt() {
  const [destinationId, setDestination] = useState('juhu-beach');
  const [origin, setOrigin] = useState('Andheri');
  const [time, setTime] = useState('18:00');
  const [state, setState] = useState<
    | { status: 'idle' }
    | { status: 'loading' }
    | { status: 'done'; result: JourneyResponse }
    | { status: 'error'; message: string }
  >({ status: 'idle' });

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const from = ORIGINS.find((o) => o.name === origin) ?? ORIGINS[0];
    if (!from) return;
    const today = slotDate(slotKeyAt(new Date()));
    const wanted = `${today}T${time}`;
    const desired = wanted < slotKeyAt(new Date()) ? slotKeyAt(new Date()) : wanted;
    setState({ status: 'loading' });
    try {
      const result = await api.journey({
        deviceId: deviceId(),
        cityId: 'mumbai',
        origin: { lat: from.lat, lng: from.lng },
        destinationId,
        desired,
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
  const suggestion = result?.suggestion;

  return (
    <section id="try" className={`${styles.chapter} ${styles.try}`} aria-labelledby="try-title">
      <p className={styles.kicker}>Chapter 6 · Try it, live</p>
      <h2 id="try-title" className={styles.chapterTitle}>
        Ask it <em className="accent">yourself.</em>
      </h2>
      <LiveCounter />
      <div className={styles.tryGrid}>
        <form className={styles.tryForm} onSubmit={submit}>
          <label>
            Going to
            <select value={destinationId} onChange={(e) => setDestination(e.target.value)}>
              {DESTINATIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            From
            <select value={origin} onChange={(e) => setOrigin(e.target.value)}>
              {ORIGINS.map((o) => (
                <option key={o.name}>{o.name}</option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>Leaving today around</legend>
            <div className={styles.chips}>
              {TIMES.map((t) => (
                <label key={t} className={time === t ? styles.chipOn : undefined}>
                  <input
                    type="radio"
                    name="try-time"
                    value={t}
                    checked={time === t}
                    onChange={() => setTime(t)}
                  />
                  <span className="mono">{clockLabel(Number(t.slice(0, 2)) * 60)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" className="btn btn-red" disabled={state.status === 'loading'}>
            Get my suggestion
          </button>
        </form>
        <div className={styles.tryResult} aria-live="polite">
          {state.status === 'idle' ? (
            <p className={styles.body}>
              Pick a place and a time. Ask from two phones and compare: you’ll often get different
              answers, on purpose.
            </p>
          ) : null}
          {state.status === 'loading' ? <Loading label="Finding your journey" /> : null}
          {state.status === 'error' ? (
            <ErrorState message={state.message} retryLabel="Try again" onRetry={() => submit()} />
          ) : null}
          {result && suggestion ? (
            <>
              <Ticket
                tone="yellow"
                eyebrow={`Bheed · ${EN[`mode.${suggestion.mode}`]}`}
                title={`Leave ${timeLabel(suggestion.depart)} · ${EN[`mode.${suggestion.mode}`]}`}
                rows={[
                  {
                    label: EN[crowdLabelKey(suggestion.mode)],
                    value: EN[levelLabelKey(suggestion.mode, suggestion.originLevel)],
                  },
                  {
                    label: result.destination.name,
                    value: `${pct(suggestion.destinationCrowd)} full`,
                  },
                  { label: 'Reach', value: arrivalLabel(suggestion.depart, suggestion.totalMins) },
                  { label: 'Door to door', value: duration(suggestion.totalMins) },
                ]}
                stub={timeLabel(suggestion.depart)}
                footer={
                  result.lessCrowdedPct && result.lessCrowdedPct >= 5 ? (
                    <p className={styles.lessCrowded}>~{result.lessCrowdedPct}% less crowded</p>
                  ) : null
                }
              />
              {result.destination.atDesired ? (
                <p className={styles.body}>
                  Leaving at your time instead: {result.destination.name} would be{' '}
                  <CrowdChip
                    level={result.destination.atDesired.level}
                    label={EN[`level.${result.destination.atDesired.level}`]}
                    detail={pct(result.destination.atDesired.occ)}
                  />
                </p>
              ) : null}
              <Link href="/app/" className="btn">
                Open the full app →
              </Link>
            </>
          ) : null}
          {result && !suggestion ? <p className={styles.body}>{EN['result.none']}</p> : null}
        </div>
      </div>
    </section>
  );
}

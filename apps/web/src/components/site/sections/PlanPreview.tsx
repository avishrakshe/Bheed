import { HourStrip } from '@/components/ui/HourStrip';
import { clock, slotOf, slotState, type SlotState } from '@/lib/hours';
import { CAPTURED_ON, EXAMPLE, TRIP_DAY } from '../data';
import add from '../addons.module.css';
import styles from '../site.module.css';

const MODE: Record<string, string> = {
  local: 'Local train',
  metro: 'Metro',
  bus: 'City bus',
  road: 'Cab or auto',
  walk: 'Walk',
};

const WORD: Record<SlotState, string> = {
  quiet: 'Quiet',
  busy: 'Busy',
  packed: 'Packed',
  avoid: 'Avoid',
  closed: 'Closed',
};

const pct = (occ: number) => `${Math.round(occ * 100)}%`;

/**
 * How it works, shown with a real answer from the app's planner (Andheri to CSMT) in a phone
 * frame. It is a picture of an answer, not a form. Every number comes from data/example.json,
 * which scripts/site-data.mjs captures from the Bheed API.
 */
export function PlanPreview() {
  const { destination: dest, suggestion: s, lessCrowdedPct, from, desired } = EXAMPLE;
  const asked = dest.atDesired ? slotOf(dest.atDesired.slot) : null;
  const arrive = dest.onArrival ? slotOf(dest.onArrival.slot) : slotOf(s.arrive);
  const arriveState = slotState(dest, arrive);
  const askedState = asked !== null ? slotState(dest, asked) : null;
  const leave = clock(slotOf(s.depart));
  const wanted = clock(slotOf(desired));
  const route = s.boardStop && s.alightStop ? `${s.boardStop} to ${s.alightStop}` : '';

  return (
    <section
      id="how"
      className={`${styles.section} ${styles.light} ${add.how}`}
      aria-labelledby="how-title"
    >
      <div className={add.howText}>
        <p className={add.kicker}>How it works</p>
        <h2 id="how-title" className={styles.title}>
          One question.
          <br />
          One clear answer.
        </h2>
        <p className={styles.lede}>
          Tell Bheed where you’re going and roughly when. It checks how full every way there will
          be, and the place itself, then gives you one time and one way to go.
        </p>
        <ol className={add.steps}>
          <li>
            <b>Say where and when.</b> Andheri to CSMT, {TRIP_DAY}, around {wanted}.
          </li>
          <li>
            <b>Bheed compares every way.</b> Local train, metro, bus, cab and walking, each with its
            crowd.
          </li>
          <li>
            <b>Go at the quiet time.</b> One answer: when to leave and how.
          </li>
        </ol>
      </div>

      <figure className={add.figure}>
        <div className={add.phone} aria-hidden="true">
          <div className={add.screen}>
            <p className={add.trip}>
              {from} → {dest.name}
            </p>
            <p className={add.ask}>
              {TRIP_DAY}, leaving around {wanted}
            </p>
            <div className={add.verdict}>
              <span className={add.verdictKicker}>Bheed suggests</span>
              <strong className={add.time}>Leave {leave}</strong>
              <p className={add.modeLine}>
                <TrainIcon />
                <span>
                  {MODE[s.mode] ?? s.mode}
                  {route ? `, ${route}` : ''} · {s.totalMins} min
                </span>
              </p>
              <p className={add.crowd}>
                <i data-state={arriveState} />
                {WORD[arriveState]} when you arrive · {pct(s.destinationCrowd)} full
              </p>
            </div>
            {lessCrowdedPct !== null && lessCrowdedPct >= 5 && askedState ? (
              <p className={add.win}>
                {lessCrowdedPct}% less crowded than your time ({WORD[askedState].toLowerCase()})
              </p>
            ) : null}
            <HourStrip
              day={dest}
              step="half"
              fromHour={7}
              toHour={15}
              size="sm"
              caption={`${dest.name} through the morning`}
              summary=""
              marks={[
                { slot: arrive, label: `Arrive ${clock(arrive)}`, tone: 'go' },
                ...(asked !== null
                  ? [{ slot: asked, label: 'Your time', tone: 'you' as const }]
                  : []),
              ]}
            />
          </div>
        </div>
        <figcaption className={add.caption}>
          <b>A real answer from Bheed’s planner.</b> {from} to {dest.name} on a {TRIP_DAY}: leaving
          around {wanted} gets you to CSMT when it is{' '}
          {askedState ? WORD[askedState].toLowerCase() : 'crowded'}
          {dest.atDesired ? ` (${pct(dest.atDesired.occ)} full)` : ''}. Bheed suggests leaving at{' '}
          {leave} and arriving when it is {WORD[arriveState].toLowerCase()} (
          {pct(s.destinationCrowd)}). Captured on {CAPTURED_ON}.
        </figcaption>
      </figure>
    </section>
  );
}

function TrainIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="3" width="14" height="14" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 11h14M8.5 21l2-4M15.5 21l-2-4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="9" cy="14" r="1" fill="currentColor" />
      <circle cx="15" cy="14" r="1" fill="currentColor" />
    </svg>
  );
}

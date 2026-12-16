import type { CSSProperties } from 'react';
import { clock, slotState, type DayForecast, type SlotState } from '@/lib/hours';
import styles from './HourStrip.module.css';

export interface HourMark {
  /** Half-hour slot index from midnight (0-47). */
  slot: number;
  label: string;
  /** "go" is Bheed's time (brand red); "you" is the time someone asked for (outlined). */
  tone?: 'go' | 'you';
}

/** The word for each state, in the reader's language. */
export type StateWords = Record<SlotState, string>;

export const ENGLISH_WORDS: StateWords = {
  quiet: 'Quiet',
  busy: 'Busy',
  packed: 'Packed',
  avoid: 'Avoid',
  closed: 'Closed',
};

const ORDER: SlotState[] = ['quiet', 'busy', 'packed', 'avoid', 'closed'];

/**
 * Bheed's signature visual: one place's crowd through the day, quiet to packed, with Bheed's time
 * marked. Each level has its own shape as well as its colour (hollow, tinted, solid, hatched, a
 * dotted stub when closed) and a word in the legend, so colour never carries the meaning alone.
 * Screen readers get `summary` instead of the bars.
 */
export function HourStrip({
  day,
  summary,
  fromHour = 6,
  toHour = 24,
  marks = [],
  words = ENGLISH_WORDS,
  caption,
  legend = true,
  size = 'md',
  step = 'hour',
  className,
}: {
  day: DayForecast;
  /** What the strip says, in one or two sentences. */
  summary: string;
  fromHour?: number;
  toHour?: number;
  marks?: HourMark[];
  words?: StateWords;
  /** A short visible title, such as "Sunday forecast". */
  caption?: string;
  legend?: boolean;
  size?: 'sm' | 'md';
  /** One bar per hour (the slot on the hour) or per half hour. */
  step?: 'hour' | 'half';
  className?: string;
}) {
  const inc = step === 'hour' ? 2 : 1;
  const slots: number[] = [];
  for (let s = fromHour * 2; s < toHour * 2; s += inc) slots.push(s);
  const n = slots.length;
  const states = slots.map((s) => slotState(day, s));
  const present = ORDER.filter((s) => states.includes(s));
  // Axis ticks every six hours, where they fall inside the range.
  const ticks = [0, 6, 12, 18, 24].filter((h) => h >= fromHour && h <= toHour);
  const shown = marks.filter((m) => m.slot >= fromHour * 2 && m.slot < toHour * 2);

  return (
    <div
      className={[styles.strip, styles[size], className].filter(Boolean).join(' ')}
      role="img"
      aria-label={summary}
      style={{ '--n': n, '--rows': shown.length } as CSSProperties}
    >
      {caption ? <span className={styles.caption}>{caption}</span> : null}
      <div className={styles.plot}>
        {shown.map((m, row) => {
          const i = Math.floor((m.slot - fromHour * 2) / inc);
          const at = (i + 0.5) / n;
          const edge = at < 0.18 ? 'start' : at > 0.82 ? 'end' : 'mid';
          return (
            <span
              key={`${m.slot}-${m.label}`}
              className={styles.mark}
              data-tone={m.tone ?? 'go'}
              data-edge={edge}
              style={{ '--i': i, '--row': row } as CSSProperties}
            >
              <b>{m.label}</b>
            </span>
          );
        })}
        <div className={styles.bars}>
          {slots.map((s, k) => {
            const state = states[k] ?? 'closed';
            const occ = day.occ[s] ?? 0;
            return (
              <span
                key={s}
                className={styles.bar}
                data-state={state}
                style={{ '--h': Math.max(occ, 0.06), '--k': k } as CSSProperties}
              />
            );
          })}
        </div>
      </div>
      <div className={styles.axis} aria-hidden="true">
        {ticks.map((h) => (
          <span key={h} style={{ '--at': ((h - fromHour) * 2) / inc / n } as CSSProperties}>
            {clock(h * 2)}
          </span>
        ))}
      </div>
      {legend ? (
        <ul className={styles.legend}>
          {present.map((s) => (
            <li key={s}>
              <i data-state={s} />
              {words[s]}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

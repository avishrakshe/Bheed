'use client';

import { useRef, useState } from 'react';
import simulation from '@/data/simulation.json';
import { timeLabel } from '@/lib/format';
import { ScrollTrigger, useGsap } from '../motion';
import { band, storyState } from '../storyState';
import styles from '../story.module.css';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const NORMAL_PEAK = Math.round(simulation.normal.peak * 100);
const NORMAL_PICK =
  simulation.slots.find((s) => s.label === simulation.normal.pick)?.slot ??
  simulation.scenario.desired;
const BHEED_PEAK = Math.round(simulation.bheed.peak * 100);

/** Scroll layout inside the pinned chapter: walk in, pause, then switch to Bheed. */
const WALK_END = 0.4;
const MODE_START = 0.5;
const MODE_END = 0.92;

interface View {
  walk: number;
  mode: number;
}

const fillColor = (occ: number) =>
  occ >= 0.85 ? 'var(--avoid)' : occ >= 0.6 ? 'var(--dusk)' : 'var(--kaali-peeli)';

function Meter({ view }: { view: View }) {
  const rows = simulation.slots.map((slot, i) => {
    const normal = simulation.normal.perSlot[i] ?? { occ: slot.base, goers: 0 };
    const bheed = simulation.bheed.perSlot[i] ?? { occ: slot.base, goers: 0 };
    return {
      slot: slot.slot,
      occ: lerp(slot.base, lerp(normal.occ, bheed.occ, view.mode), view.walk),
      goers: Math.round(lerp(normal.goers, bheed.goers, view.mode) * view.walk),
    };
  });
  const peak = Math.round(Math.max(...rows.map((r) => r.occ)) * 100);
  return (
    <div className={styles.meter}>
      <p className={styles.meterLabel}>Peak crowd at Juhu</p>
      <p className={`${styles.meterValue} mono`}>{peak}%</p>
      <div
        className={styles.gateBars}
        role="img"
        aria-label={`Peak ${peak}%. ${rows.map((r) => `${timeLabel(r.slot)}: ${r.goers} people`).join(', ')}`}
      >
        {rows.map((r) => (
          <div key={r.slot} className={styles.gateBar}>
            <span
              className={styles.gateFill}
              style={{ height: `${Math.round(r.occ * 100)}%`, background: fillColor(r.occ) }}
            />
            <span className="mono">{timeLabel(r.slot).replace(' PM', '')}</span>
            <span className={`${styles.gateCount} mono`}>{r.goers}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Chapter 6, the heart of the story: herd vs anti-herd, with the real simulation output. */
export function AntiHerd({ animate }: { animate: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const [view, setView] = useState<View>({ walk: 1, mode: animate ? 0 : 1 });

  useGsap(
    ref,
    () => {
      trigger.current = ScrollTrigger.create({
        trigger: ref.current,
        start: 'top top',
        end: '+=220%',
        pin: true,
        scrub: true,
        onToggle: (self) => {
          storyState.scene = self.isActive ? 'gates' : 'street';
        },
        onUpdate: (self) => {
          const walk = band(self.progress, 0, WALK_END);
          const mode = band(self.progress, MODE_START, MODE_END);
          storyState.walk = walk;
          storyState.mode = mode;
          setView((v) =>
            Math.abs(v.walk - walk) > 0.01 || Math.abs(v.mode - mode) > 0.01 ? { walk, mode } : v,
          );
        },
      });
      setView({ walk: 0, mode: 0 });
    },
    animate,
  );

  /** Buttons jump to the matching point of the pinned scroll, or toggle directly when static. */
  function show(mode: 0 | 1) {
    const st = trigger.current;
    if (!animate || !st) {
      setView({ walk: 1, mode });
      return;
    }
    const at = mode === 0 ? (WALK_END + MODE_START) / 2 : 1;
    window.scrollTo({ top: st.start + (st.end - st.start) * at, behavior: 'smooth' });
  }

  const isBheed = view.mode > 0.5;
  return (
    <section
      ref={ref}
      className={`${styles.chapter} ${styles.antiHerd} ${animate ? '' : styles.staticPanel}`}
      data-scene={animate ? 'gates' : undefined}
      aria-labelledby="herd-title"
    >
      <div className={styles.herdPanel}>
        <p className={styles.kicker}>Chapter 5 · The anti-herd moment</p>
        <h2 id="herd-title" className={styles.chapterTitle}>
          150 people. <em className="accent">One idea:</em> Juhu at 6 PM.
        </h2>
        <div className={styles.toggle} role="group" aria-label="Which app are they using?">
          <button type="button" aria-pressed={!isBheed} onClick={() => show(0)}>
            Normal app
          </button>
          <button type="button" aria-pressed={isBheed} onClick={() => show(1)}>
            Bheed
          </button>
        </div>
        <p className={styles.body}>
          {isBheed ? (
            <>
              Bheed gives each person their own time, weighted by how much room every slot has left,
              and feeds every suggestion back into the forecast. The crowd spreads across five
              gates. Peak: <strong>{BHEED_PEAK}%</strong>.
            </>
          ) : (
            <>
              A normal app shows everyone the same “quietest” slot, {timeLabel(NORMAL_PICK)}. So
              everyone goes then, and it becomes the most crowded time of the evening. Peak:{' '}
              <strong>{NORMAL_PEAK}%</strong>.
            </>
          )}
        </p>
        <p className={styles.footnote}>
          From <code>scripts/simulate.ts</code>: {simulation.scenario.users} simulated people,
          seeded baselines, ±{simulation.scenario.flexMins} min flexibility.
        </p>
      </div>
      <Meter view={view} />
    </section>
  );
}

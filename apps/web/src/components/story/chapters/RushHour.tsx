'use client';

import { useRef, useState } from 'react';
import { SplitFlap } from '@/components/ui/SplitFlap';
import { gsap, useGsap } from '../motion';
import { storyState } from '../storyState';
import styles from '../story.module.css';

const LINES = [
  ['Your train:', 'packed.'],
  ['Your bus:', 'packed.'],
  ['Your road:', 'jammed.'],
  ['You find out only', 'after you’re in it.'],
] as const;

/** 5:30 → 6:30 PM in five-minute ticks, from scroll progress. */
function clockAt(progress: number): string {
  const minutes = 17 * 60 + 30 + Math.round((progress * 60) / 5) * 5;
  const h = Math.floor(minutes / 60) - 12;
  return `${h}:${String(minutes % 60).padStart(2, '0')} PM`;
}

/** Chapter 2. Scrolling advances the clock; the bus fills and slows, the road turns red. */
export function RushHour({ animate }: { animate: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [clock, setClock] = useState(animate ? '5:30 PM' : '6:30 PM');

  useGsap(
    ref,
    () => {
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: ref.current,
          start: 'top top',
          end: '+=180%',
          pin: true,
          scrub: 0.6,
          onUpdate: (self) => {
            storyState.rush = self.progress;
            setClock(clockAt(self.progress));
          },
          onLeaveBack: () => {
            storyState.rush = 0;
          },
        },
      });
      timeline.from('[data-line]', { autoAlpha: 0, y: 26, stagger: 0.5, duration: 0.6 }, 0.15);
    },
    animate,
  );

  return (
    <section
      ref={ref}
      id="rush"
      className={`${styles.chapter} ${styles.rush}`}
      data-scene="street"
      aria-labelledby="rush-title"
    >
      <div className={styles.rushPanel}>
        <p className={styles.kicker}>Chapter 1 · The daily commute</p>
        <h2 id="rush-title" className={styles.chapterTitle}>
          <em className="accent">6:00 PM.</em> Office leaving hour.
        </h2>
        <p className={styles.body}>
          You want to get to Juhu Beach. You leave at six, along with everyone else in Andheri East.
        </p>
        <ul className={styles.rushLines}>
          {LINES.map(([lead, punch]) => (
            <li key={lead} data-line>
              {lead} <strong>{punch}</strong>
            </li>
          ))}
        </ul>
      </div>
      <div className={styles.rushClock} aria-live="off">
        <SplitFlap text={clock} size="lg" label={`Time: ${clock}`} />
      </div>
    </section>
  );
}

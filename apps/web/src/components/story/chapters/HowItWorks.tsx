'use client';

import { useRef } from 'react';
import { gsap, useGsap } from '../motion';
import styles from '../story.module.css';

const SIGNALS = [
  { label: 'Rider reports', detail: 'Seat · standing · packed', color: '#3e7b5a', y: 60 },
  { label: '“I’m going” plans', detail: 'Who has committed', color: '#c8281e', y: 150 },
  { label: 'People checking', detail: 'Who is looking', color: '#f2b705', y: 240 },
  { label: 'Context', detail: 'Rain · holidays · traffic', color: '#2c5f7c', y: 330 },
];

/** Chapter 5. Four signals flow through pipes into the Bheed station; out comes one ticket. */
export function HowItWorks({ animate }: { animate: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useGsap(
    ref,
    () => {
      gsap.from('[data-pipe]', {
        strokeDashoffset: 520,
        duration: 1,
        stagger: 0.15,
        ease: 'power2.out',
        scrollTrigger: { trigger: ref.current, start: 'top 70%', end: 'center center', scrub: 0.6 },
      });
      gsap.from('[data-out]', {
        autoAlpha: 0,
        x: -30,
        scrollTrigger: { trigger: ref.current, start: 'top 30%', end: 'center 40%', scrub: 0.6 },
      });
    },
    animate,
  );

  return (
    <section ref={ref} className={`${styles.chapter} ${styles.how}`} aria-labelledby="how-title">
      <p className={styles.kicker}>Chapter 4 · How Bheed works</p>
      <h2 id="how-title" className={styles.chapterTitle}>
        Four signals, <em className="accent">one answer.</em>
      </h2>
      <div className={styles.howGrid}>
        <svg viewBox="0 0 760 400" className={styles.pipes} role="img" aria-labelledby="pipes-desc">
          <desc id="pipes-desc">
            Rider reports, plans, people checking and context like rain flow into the Bheed station,
            which prints one journey ticket.
          </desc>
          {SIGNALS.map((s) => (
            <g key={s.label}>
              <path
                d={`M190 ${s.y} C 320 ${s.y}, 320 200, 430 200`}
                fill="none"
                stroke={s.color}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray="520"
                data-pipe
              />
              <path
                d={`M190 ${s.y} C 320 ${s.y}, 320 200, 430 200`}
                fill="none"
                stroke="#f3ebdd"
                strokeWidth="3"
                strokeDasharray="2 16"
                className={styles.flow}
              />
              <rect
                x="8"
                y={s.y - 30}
                width="190"
                height="60"
                rx="12"
                fill="#fbf6ec"
                stroke="#1c1b18"
                strokeWidth="2"
              />
              <text x="20" y={s.y - 4} className={styles.svgLabel}>
                {s.label}
              </text>
              <text x="20" y={s.y + 16} className={styles.svgDetail}>
                {s.detail}
              </text>
            </g>
          ))}
          <g>
            <rect x="430" y="130" width="160" height="140" rx="10" fill="#c8281e" />
            <path d="M420 136 L510 84 L600 136 Z" fill="#a3241b" />
            <rect x="470" y="200" width="80" height="70" rx="6" fill="#f3ebdd" />
            <text x="510" y="168" textAnchor="middle" className={styles.svgStation}>
              BHEED
            </text>
          </g>
          <g data-out>
            <path d="M590 210 H610" stroke="#1c1b18" strokeWidth="4" />
            <rect
              x="610"
              y="170"
              width="146"
              height="80"
              rx="8"
              fill="#f7d35a"
              stroke="#1c1b18"
              strokeWidth="2"
            />
            <text x="683" y="203" textAnchor="middle" className={styles.svgLabel}>
              Leave 5:30
            </text>
            <text x="683" y="226" textAnchor="middle" className={styles.svgDetail}>
              Local · seats likely
            </text>
          </g>
        </svg>
        <ol className={styles.steps}>
          <li>
            <strong>Signals.</strong> Riders tap seat, standing or packed. People commit plans.
            Everyone who checks counts a little. Rain and holidays nudge it.
          </li>
          <li>
            <strong>Forecast.</strong> Each place and line has a seeded baseline for every half
            hour. Live signals correct it, smoothed so one spike doesn’t send everyone running.
          </li>
          <li>
            <strong>Anti-herd suggestion.</strong> Instead of telling everyone the single best time,
            Bheed spreads people across good times in proportion to the room each one has left.
          </li>
        </ol>
      </div>
    </section>
  );
}

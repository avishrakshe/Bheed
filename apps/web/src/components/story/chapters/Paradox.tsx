'use client';

import { useRef } from 'react';
import { seeded } from '@/components/three/palette';
import { gsap, useGsap } from '../motion';
import styles from '../story.module.css';

const COLORS = ['#c8281e', '#f2b705', '#2c5f7c', '#3e7b5a', '#e9835b', '#7a5c9e'];

const crowd = (seed: number, n: number) => {
  const rand = seeded(seed);
  return Array.from({ length: n }, (_, i) => ({
    x: 30 + rand() * 340,
    y: 150 + rand() * 70,
    c: COLORS[i % COLORS.length],
  }));
};

const LEFT = crowd(11, 34);
const RIGHT = crowd(12, 90);

function Beach({ side, label }: { side: 'empty' | 'full'; label: string }) {
  const people = side === 'empty' ? LEFT : RIGHT;
  return (
    <figure className={styles.beachFigure}>
      <svg viewBox="0 0 400 300" role="img" aria-label={label}>
        <rect width="400" height="300" fill="#f6e7c4" />
        <circle cx="320" cy="70" r="34" fill="#e9835b" />
        <rect y="100" width="400" height="44" fill="#2c5f7c" />
        <path d="M0 144 Q100 132 200 144 T400 144 V300 H0 Z" fill="#e9cf9b" />
        {side === 'empty' ? (
          <g data-tumbleweed>
            <circle
              cx="-30"
              cy="232"
              r="13"
              fill="none"
              stroke="#8b6a45"
              strokeWidth="3"
              strokeDasharray="6 4"
            />
          </g>
        ) : null}
        {people.map((p, i) => (
          <g key={i} data-person transform={`translate(${p.x} ${p.y})`}>
            <rect x="-3" y="0" width="6" height="12" rx="3" fill={p.c} />
            <circle cx="0" cy="-4" r="3.6" fill="#3a2a1e" />
          </g>
        ))}
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

/** Chapter 3. Two Juhu beaches: everyone stays home, or everyone goes. */
export function Paradox({ animate }: { animate: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useGsap(
    ref,
    () => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: ref.current,
          start: 'top top',
          end: '+=140%',
          pin: true,
          scrub: 0.6,
        },
      });
      tl.to(
        '[data-side="empty"] [data-person]',
        { autoAlpha: 0, y: -12, stagger: { each: 0.02, from: 'random' }, duration: 0.3 },
        0,
      )
        .from(
          '[data-side="full"] [data-person]',
          { autoAlpha: 0, y: 14, stagger: { each: 0.01, from: 'random' }, duration: 0.3 },
          0,
        )
        .to(
          '[data-tumbleweed]',
          { x: 460, rotate: 720, transformOrigin: '50% 50%', duration: 1 },
          0.6,
        )
        .from('[data-farol]', { autoAlpha: 0, y: 20, duration: 0.4 }, 0.9);
    },
    animate,
  );

  return (
    <section
      ref={ref}
      className={`${styles.chapter} ${styles.paradox}`}
      aria-labelledby="paradox-title"
    >
      <p className={styles.kicker}>Chapter 2 · The weekend paradox</p>
      <h2 id="paradox-title" className={styles.chapterTitle}>
        Saturday, 6 PM. <em className="accent">Juhu.</em>
      </h2>
      <div className={styles.split}>
        <div data-side="empty">
          <Beach side="empty" label="Everyone thinks it’ll be crowded… so everyone stays home." />
        </div>
        <div data-side="full">
          <Beach side="full" label="Everyone thinks it’ll be empty… so everyone goes." />
        </div>
      </div>
      <p className={styles.farol} data-farol>
        Economists call this the <strong>El Farol Bar problem</strong> (Brian Arthur, 1994): when
        everyone acts on the same prediction, the prediction makes itself wrong.
      </p>
    </section>
  );
}

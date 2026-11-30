'use client';

import { useRef } from 'react';
import { gsap, useGsap } from '../motion';
import styles from '../story.module.css';

/** Schematic placement only: latitude/longitude mapped onto a sheet, no borders drawn. */
const PINS = [
  { name: 'Mumbai', lat: 19.08, lng: 72.88, status: 'Live' },
  { name: 'Pune', lat: 18.52, lng: 73.86, status: 'Starter' },
  { name: 'Delhi', lat: 28.61, lng: 77.21, status: 'Starter' },
  { name: 'Bengaluru', lat: 12.97, lng: 77.59, status: 'Starter' },
  { name: 'Ahmedabad', lat: 23.02, lng: 72.57, status: 'Soon' },
  { name: 'Jaipur', lat: 26.91, lng: 75.79, status: 'Soon' },
  { name: 'Lucknow', lat: 26.85, lng: 80.95, status: 'Soon' },
  { name: 'Kolkata', lat: 22.57, lng: 88.36, status: 'Soon' },
  { name: 'Hyderabad', lat: 17.39, lng: 78.49, status: 'Starter' },
  { name: 'Chennai', lat: 13.08, lng: 80.27, status: 'Starter' },
  { name: 'Nagpur', lat: 21.15, lng: 79.09, status: 'Soon' },
  { name: 'Kochi', lat: 9.93, lng: 76.27, status: 'Soon' },
];

const x = (lng: number) => ((lng - 68) / (90 - 68)) * 520 + 40;
const y = (lat: number) => ((31 - lat) / (31 - 8)) * 520 + 30;

const TONE: Record<string, string> = { Live: '#c8281e', Starter: '#f2b705', Soon: '#fbf6ec' };

/** Chapter 8. Where Bheed goes next. */
export function Bharat({ animate }: { animate: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useGsap(
    ref,
    () => {
      gsap.from('[data-pin]', {
        scale: 0,
        transformOrigin: '50% 100%',
        stagger: 0.08,
        ease: 'back.out(2)',
        scrollTrigger: { trigger: ref.current, start: 'top 65%' },
      });
    },
    animate,
  );

  return (
    <section
      ref={ref}
      className={`${styles.chapter} ${styles.bharat}`}
      aria-labelledby="bharat-title"
    >
      <p className={styles.kicker}>Chapter 7 · Bharat</p>
      <h2 id="bharat-title" className={styles.chapterTitle}>
        Every Indian city has <em className="accent">a 6 PM.</em>
      </h2>
      <div className={styles.bharatGrid}>
        <svg
          viewBox="0 0 600 600"
          className={styles.pinboard}
          role="img"
          aria-labelledby="pins-desc"
        >
          <desc id="pins-desc">
            Mumbai is live. Delhi, Bengaluru, Pune, Hyderabad and Chennai are starter cities.
            Ahmedabad, Jaipur, Lucknow, Kolkata, Nagpur and Kochi are coming soon.
          </desc>
          <rect x="10" y="10" width="580" height="580" rx="24" fill="#e9ddc8" />
          {Array.from({ length: 11 }, (_, i) => (
            <line
              key={`v${i}`}
              x1={40 + i * 52}
              y1="30"
              x2={40 + i * 52}
              y2="570"
              stroke="#dccbab"
              strokeWidth="1"
            />
          ))}
          {Array.from({ length: 11 }, (_, i) => (
            <line
              key={`h${i}`}
              x1="30"
              y1={40 + i * 52}
              x2="570"
              y2={40 + i * 52}
              stroke="#dccbab"
              strokeWidth="1"
            />
          ))}
          {PINS.map((pin) => (
            <g key={pin.name} data-pin transform={`translate(${x(pin.lng)} ${y(pin.lat)})`}>
              <path
                d="M0 0 C-14 -18 -14 -34 0 -38 C14 -34 14 -18 0 0 Z"
                fill={TONE[pin.status]}
                stroke="#1c1b18"
                strokeWidth="2"
              />
              <circle cx="0" cy="-24" r="4.5" fill="#1c1b18" />
              <text x="14" y="-22" className={styles.pinLabel}>
                {pin.name}
              </text>
              <text x="14" y="-6" className={styles.pinStatus}>
                {pin.status}
              </text>
            </g>
          ))}
        </svg>
        <dl className={styles.numbers}>
          <div>
            <dt>Daily Mumbai local riders</dt>
            <dd>
              <span className="mono">~93 lakh</span> on a working morning
            </dd>
          </div>
          <div>
            <dt>Festival mode</dt>
            <dd>
              Ganpati visarjan, Durga Puja pandal-hopping, Kumbh-scale crowds: spreading people out
              is a safety feature.
            </dd>
          </div>
          <div>
            <dt>Languages</dt>
            <dd>
              English · <span className="deva">हिंदी</span> · <span className="deva">मराठी</span>
            </dd>
          </div>
        </dl>
      </div>
      <p className={styles.footnote}>
        Schematic placement, not a map. Ridership: The Week, March 2026.
      </p>
    </section>
  );
}

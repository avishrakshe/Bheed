'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { gsap, useGsap } from '../motion';
import styles from '../story.module.css';

const STATIONS = [
  { x: 60, name: 'Vercel', why: 'CDN + HTTPS' },
  { x: 200, name: 'Functions', why: 'API in Mumbai' },
  { x: 340, name: 'Bheed core', why: 'Forecast + anti-herd' },
  { x: 480, name: 'Upstash Redis', why: 'Counters + 72 h TTL' },
  { x: 620, name: 'GitHub Actions', why: 'Tests every push' },
];

const BRANCH = [
  { x: 340, y: 230, name: 'Open-Meteo', why: 'Rain, every 30 min' },
  { x: 480, y: 230, name: 'MapLibre', why: 'Live crowd map' },
  { x: 620, y: 230, name: 'Capacitor', why: 'Android app' },
];

const RESEARCH = [
  {
    who: 'Helbing et al.',
    title: 'Volatile Decision Dynamics',
    finding:
      'Forecasts get invalidated by people reacting to them. Giving people user-specific recommendations reduces the overreaction.',
    ref: 'arXiv cond-mat/0112479',
  },
  {
    who: 'Krall et al., 2021',
    title: 'Obscuring digital route choice information prevents delay-induced congestion',
    finding:
      'Not sending everyone the same live information stops a crowd from swinging back and forth.',
    ref: 'arXiv 2105.11790',
  },
  {
    who: 'Balaji Prabhakar, Stanford',
    title: 'Incentives for off-peak travel',
    finding:
      'An incentive scheme for Infosys commuters in Bengaluru doubled off-peak commuting. In Singapore’s INSINC trial, 20% of commuters made 76% of peak trips.',
    ref: 'INSINC / Bengaluru pilot',
  },
];

/** Chapter 9. The architecture as a railway map, the research, and the way out. */
export function BuiltOn({ animate }: { animate: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useGsap(
    ref,
    () => {
      gsap.from('[data-track]', {
        strokeDashoffset: 900,
        duration: 1.2,
        scrollTrigger: {
          trigger: '[data-railmap]',
          start: 'top 75%',
          end: 'bottom 60%',
          scrub: 0.6,
        },
      });
      gsap.to('[data-cta-bus]', {
        x: () => window.innerWidth + 200,
        ease: 'none',
        scrollTrigger: { trigger: '[data-cta]', start: 'top 80%', end: 'bottom 20%', scrub: 0.5 },
      });
    },
    animate,
  );

  return (
    <section
      ref={ref}
      className={`${styles.chapter} ${styles.built}`}
      aria-labelledby="built-title"
    >
      <p className={styles.kicker}>Chapter 8 · Built for the web, and on research</p>
      <h2 id="built-title" className={styles.chapterTitle}>
        A little <em className="accent">railway</em> of services.
      </h2>
      <svg
        viewBox="0 0 700 300"
        className={styles.railmap}
        data-railmap
        role="img"
        aria-labelledby="rail-desc"
      >
        <desc id="rail-desc">
          The site is served by Vercel. API requests run as Vercel Functions in Mumbai, where the
          Bheed core forecasts crowds and picks anti-herd suggestions, and counters are kept in
          Upstash Redis with a 72-hour expiry. GitHub Actions runs every test on each push.
          Open-Meteo supplies rain forecasts every 30 minutes, MapLibre draws the live crowd map,
          and Capacitor turns the planner into the Android app.
        </desc>
        <path
          d="M60 110 H620"
          stroke="#c8281e"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray="900"
          data-track
          fill="none"
        />
        <path
          d="M340 110 C 340 170, 340 170, 340 230 M480 110 V230 M620 110 V230"
          stroke="#2c5f7c"
          strokeWidth="8"
          strokeLinecap="round"
          fill="none"
        />
        {STATIONS.map((s) => (
          <g key={s.name} transform={`translate(${s.x} 110)`}>
            <circle r="15" fill="#fbf6ec" stroke="#1c1b18" strokeWidth="4" />
            <text y="-44" textAnchor="middle" className={styles.svgLabel}>
              {s.name}
            </text>
            <text y="-26" textAnchor="middle" className={styles.svgDetail}>
              {s.why}
            </text>
          </g>
        ))}
        {BRANCH.map((s) => (
          <g key={s.name} transform={`translate(${s.x} ${s.y})`}>
            <rect
              x="-11"
              y="-11"
              width="22"
              height="22"
              rx="5"
              fill="#fbf6ec"
              stroke="#1c1b18"
              strokeWidth="4"
            />
            <text y="36" textAnchor="middle" className={styles.svgLabel}>
              {s.name}
            </text>
            <text y="54" textAnchor="middle" className={styles.svgDetail}>
              {s.why}
            </text>
          </g>
        ))}
      </svg>
      <ul className={styles.research}>
        {RESEARCH.map((r) => (
          <li key={r.who} className={styles.researchCard}>
            <p className={styles.researchWho}>{r.who}</p>
            <h3>{r.title}</h3>
            <p>{r.finding}</p>
            <p className={`${styles.researchRef} mono`}>{r.ref}</p>
          </li>
        ))}
      </ul>
      <p className={styles.body}>
        And the crowd itself helps: crowdsourced crowding predictions have been reported to reach
        about 88% of the accuracy of hardware passenger counters (Transit app).
      </p>
      <div className={styles.cta} data-cta>
        <svg viewBox="0 0 220 90" className={styles.ctaBus} data-cta-bus aria-hidden="true">
          <rect x="4" y="8" width="210" height="62" rx="14" fill="#c8281e" />
          <rect x="16" y="18" width="186" height="20" rx="5" fill="#2f3a40" opacity="0.8" />
          <rect x="4" y="46" width="210" height="6" fill="#f3ebdd" />
          <circle cx="50" cy="72" r="13" fill="#1c1b18" />
          <circle cx="170" cy="72" r="13" fill="#1c1b18" />
        </svg>
        <h2 className={styles.ctaTitle}>
          Why should everyone care? Because <em className="accent">everyone is the crowd.</em>
        </h2>
        <Link href="/app/" className="btn btn-red">
          Plan your next trip →
        </Link>
      </div>
    </section>
  );
}

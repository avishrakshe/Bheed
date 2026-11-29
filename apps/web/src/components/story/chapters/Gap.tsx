'use client';

import { useRef } from 'react';
import { gsap, useGsap } from '../motion';
import styles from '../story.module.css';

const TICKETS = [
  {
    app: 'Google Maps',
    slice: 'Road traffic, transit crowd predictions and “Popular times” for places.',
  },
  { app: 'Yatri', slice: 'Where your Mumbai local is right now. Not how full it will be.' },
  { app: 'Chalo', slice: 'Live crowding on BEST buses. Buses only.' },
  { app: 'Crowd apps', slice: 'How busy one place is. Places only.' },
];

/** Chapter 4. Four paper tickets, each one slice; then they fold into one Bheed ticket. */
export function Gap({ animate }: { animate: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useGsap(
    ref,
    () => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: ref.current,
          start: 'top top',
          end: '+=160%',
          pin: true,
          scrub: 0.6,
        },
      });
      tl.from('[data-ticket]', { x: 140, rotate: 6, autoAlpha: 0, stagger: 0.25, duration: 0.5 })
        .from('[data-thread]', { scaleX: 0, transformOrigin: '0 50%', duration: 0.5 })
        .from('[data-same]', { autoAlpha: 0, y: 16, duration: 0.3 }, '<')
        .to(
          '[data-ticket]',
          {
            y: 0,
            x: (i: number) => (1.5 - i) * 60,
            scale: 0.6,
            autoAlpha: 0,
            duration: 0.6,
            stagger: 0.05,
          },
          '+=0.3',
        )
        .to('[data-thread]', { autoAlpha: 0, duration: 0.3 }, '<')
        .from(
          '[data-bheed-ticket]',
          { scale: 0.6, autoAlpha: 0, rotate: -4, duration: 0.6 },
          '-=0.3',
        );
    },
    animate,
  );

  return (
    <section ref={ref} className={`${styles.chapter} ${styles.gap}`} aria-labelledby="gap-title">
      <p className={styles.kicker}>Chapter 3 · The gap</p>
      <h2 id="gap-title" className={styles.chapterTitle}>
        Every app has <em className="accent">one slice.</em>
      </h2>
      <div className={`${styles.ticketStage} ${animate ? styles.stacked : ''}`}>
        <ol className={styles.tickets}>
          {TICKETS.map((t) => (
            <li key={t.app} data-ticket className={styles.paperTicket}>
              <span className={styles.paperTicketApp}>{t.app}</span>
              <span>{t.slice}</span>
            </li>
          ))}
        </ol>
        <span className={styles.thread} data-thread aria-hidden="true" />
        <div className={styles.bheedTicket} data-bheed-ticket>
          <span className={styles.paperTicketApp}>
            <span className="deva">भीड़</span> Bheed
          </span>
          <span>
            Destination + train + bus + road in <strong>one journey answer</strong>, and a different
            suggestion for each of us.
          </span>
        </div>
      </div>
      <p className={styles.same} data-same>
        Each one shows everyone <em className="accent">the same answer.</em> So everyone makes the
        same choice.
      </p>
    </section>
  );
}

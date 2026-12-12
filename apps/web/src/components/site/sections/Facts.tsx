'use client';

import { motion } from 'framer-motion';
import { useRef } from 'react';
import styles from '../site.module.css';

const FACTS = [
  {
    quote: 'Every place gets a crowd forecast for each half hour of the day, so “when” becomes a real choice.',
    who: 'Forecasts',
    what: 'Places, trains, buses, roads',
  },
  {
    quote: 'Local train, bus, cab, bike or on foot: Bheed compares them all and gives you one answer instead of five tabs.',
    who: 'The planner',
    what: 'Door to door',
  },
  {
    quote: 'Tell everyone the same quiet hour and it stops being quiet. Bheed spreads people across all the good times.',
    who: 'Anti-herd',
    what: 'Advice that stays true',
  },
  {
    quote: 'Riders report how full it really was. The next person’s forecast gets better with every report.',
    who: 'Reports',
    what: 'Expire within 72 hours',
  },
  {
    quote: 'No account, no login, no personal data. Whatever your phone sends expires within 72 hours.',
    who: 'Privacy',
    what: 'Nothing to sign up for',
  },
  {
    quote: 'Thirteen cities across Gujarat in the app, and Mumbai’s planner live on this page.',
    who: 'Where',
    what: 'Gujarat · Mumbai',
  },
];

/** Why it works, as a row of cards you can drag or scroll sideways. */
export function Facts() {
  const track = useRef<HTMLDivElement>(null);
  return (
    <section className={`${styles.section} ${styles.dark} ${styles.factsSection}`} aria-labelledby="facts-title">
      <div className={styles.head}>
        <div>
          <h2 id="facts-title" className={styles.title}>
            Why it works.
          </h2>
          <p className={styles.lede}>
            A crowd forecast is easy. One that stays right after thousands of people read it is the hard
            part.
          </p>
        </div>
      </div>
      <div ref={track} className={styles.factsViewport}>
        <motion.div className={styles.facts} drag="x" dragConstraints={track} dragElastic={0.08}>
          {FACTS.map((f) => (
            <article key={f.who} className={styles.fact}>
              <span className={styles.factMark} aria-hidden="true">
                “
              </span>
              <p>{f.quote}</p>
              <footer>
                <b>{f.who}</b>
                <span>{f.what}</span>
              </footer>
            </article>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

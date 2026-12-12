'use client';

import styles from '../site.module.css';

const FACTS = [
  {
    quote:
      'Every place gets a crowd forecast for each half hour of the day, so “when” becomes a real choice.',
    who: 'Forecasts',
    what: 'Places, trains, buses, roads',
  },
  {
    quote:
      'Local train, bus, cab, bike or on foot: Bheed compares them all and gives you one answer instead of five tabs.',
    who: 'The planner',
    what: 'Door to door',
  },
  {
    quote:
      'Tell everyone the same quiet hour and it stops being quiet. Bheed spreads people across all the good times.',
    who: 'Anti-herd',
    what: 'Advice that stays true',
  },
  {
    quote:
      'Riders report how full it really was. The next person’s forecast gets better with every report.',
    who: 'Reports',
    what: 'Expire within 72 hours',
  },
  {
    quote:
      'No account, no login, no personal data. Whatever your phone sends expires within 72 hours.',
    who: 'Privacy',
    what: 'Nothing to sign up for',
  },
  {
    quote: 'Thirteen cities across Gujarat in the app, and Mumbai’s planner live on this page.',
    who: 'Where',
    what: 'Gujarat · Mumbai',
  },
];

function Card({ f, hidden }: { f: (typeof FACTS)[number]; hidden?: boolean }) {
  return (
    <article className={styles.fact} aria-hidden={hidden || undefined}>
      <span className={styles.factMark} aria-hidden="true">
        “
      </span>
      <p>{f.quote}</p>
      <footer>
        <b>{f.who}</b>
        <span>{f.what}</span>
      </footer>
    </article>
  );
}

/**
 * Why it works, as a row of cards that keeps sliding sideways. The cards are drawn twice
 * and the strip moves by exactly one set, so the loop has no seam. It pauses on hover or
 * focus, and holds still (scrollable by hand) for people who ask for reduced motion.
 */
export function Facts() {
  return (
    <section
      className={`${styles.section} ${styles.dark} ${styles.factsSection}`}
      aria-labelledby="facts-title"
    >
      <div className={styles.head}>
        <div>
          <h2 id="facts-title" className={styles.title}>
            Why it works.
          </h2>
          <p className={styles.lede}>
            A crowd forecast is easy. One that stays right after thousands of people read it is the
            hard part.
          </p>
        </div>
      </div>
      <div className={styles.factsViewport}>
        <div className={styles.facts}>
          {FACTS.map((f) => (
            <Card key={f.who} f={f} />
          ))}
          {FACTS.map((f) => (
            <Card key={`${f.who}-again`} f={f} hidden />
          ))}
        </div>
      </div>
    </section>
  );
}

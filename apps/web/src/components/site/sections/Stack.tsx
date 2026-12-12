'use client';

/* eslint-disable @next/next/no-img-element -- remote Wikimedia photos in a static export */
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import Link from 'next/link';
import { useRef } from 'react';
import { PHOTOS, sized, type PhotoKey } from '../photos';
import styles from '../site.module.css';

interface Card {
  photo: PhotoKey;
  title: string;
  body: string;
  kind: string;
  peak: string;
  best: string;
}

const CARDS: Card[] = [
  {
    photo: 'marineEvening',
    title: 'Marine Drive',
    body: 'Three kilometres of sea face that the whole city walks at sunset. At seven in the morning it’s joggers, chai and the sound of the waves.',
    kind: 'Mumbai',
    peak: 'Packed 6–9 PM',
    best: 'Best 7 AM',
  },
  {
    photo: 'raniKiVav',
    title: 'Rani ki Vav',
    body: 'Seven storeys of carved stone stepping down to the water in Patan. Weekday mornings, you can hear your footsteps on every level.',
    kind: 'Patan, Gujarat',
    peak: 'Packed on Sundays',
    best: 'Best 9 AM weekday',
  },
  {
    photo: 'gateway',
    title: 'Gateway of India',
    body: 'Ferries, photographers and a wall of selfie sticks by evening. Before ten, the harbour is mostly yours.',
    kind: 'Mumbai',
    peak: 'Packed 4–8 PM',
    best: 'Best 8 AM',
  },
  {
    photo: 'adalaj',
    title: 'Adalaj stepwell',
    body: 'Five levels of cool stone outside Ahmedabad. School groups arrive late morning; early light through the shafts is the reason to come.',
    kind: 'Gandhinagar, Gujarat',
    peak: 'Busy 11 AM–1 PM',
    best: 'Best 8:30 AM',
  },
  {
    photo: 'kondana',
    title: 'Kondana caves',
    body: 'Buddhist caves behind a monsoon waterfall in the Sahyadris. Weekend trekkers come in waves; a weekday visit feels like a discovery.',
    kind: 'Karjat, Maharashtra',
    peak: 'Busy on weekends',
    best: 'Best weekday',
  },
  {
    photo: 'somnath',
    title: 'Somnath temple',
    body: 'The first of the twelve jyotirlingas, on the shore of the Arabian Sea. The evening aarti draws the crowd; at sunrise you have the sea wall almost to yourself.',
    kind: 'Somnath, Gujarat',
    peak: 'Packed at evening aarti',
    best: 'Best at sunrise',
  },
];

function StackCard({
  card,
  i,
  progress,
}: {
  card: Card;
  i: number;
  progress: MotionValue<number>;
}) {
  const n = CARDS.length;
  // Cards that have been covered shrink back a little, so the pile reads as a stack.
  const scale = useTransform(progress, [i / n, 1], [1, 1 - (n - 1 - i) * 0.035]);
  const shade = useTransform(
    progress,
    [i / n, Math.min(1, (i + 1) / n)],
    [0, i === n - 1 ? 0 : 0.35],
  );
  return (
    <div className={styles.stackSlot}>
      <motion.article
        className={styles.stackCard}
        style={{ scale, top: `calc(96px + ${i * 14}px)` }}
      >
        <img
          src={sized(PHOTOS[card.photo].src, 1920)}
          alt={PHOTOS[card.photo].alt}
          loading="lazy"
        />
        <motion.span className={styles.stackShade} style={{ opacity: shade }} aria-hidden="true" />
        <div className={styles.stackText}>
          <h3>{card.title}</h3>
          <p>{card.body}</p>
          <p className={styles.pills}>
            <em className={styles.pillRed}>{card.kind}</em>
            <em>{card.peak}</em>
            <em>{card.best}</em>
          </p>
        </div>
      </motion.article>
    </div>
  );
}

/** Places as a pile of photo cards; each one slides up over the last. */
export function Stack() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  return (
    <section
      id="places"
      className={`${styles.section} ${styles.light}`}
      aria-labelledby="stack-title"
    >
      <div className={styles.head}>
        <div>
          <h2 id="stack-title" className={styles.title}>
            Pick your hour.
          </h2>
          <p className={styles.lede}>
            Same place, different time, a completely different day. Every place in Bheed comes with
            a crowd forecast for each half hour, so you can choose the quiet one.
          </p>
        </div>
        <Link href="/app/" className={`${styles.btn} ${styles.btnDark}`}>
          See every place
        </Link>
      </div>
      <div ref={ref} className={styles.stack}>
        {CARDS.map((card, i) => (
          <StackCard key={card.title} card={card} i={i} progress={scrollYProgress} />
        ))}
      </div>
    </section>
  );
}

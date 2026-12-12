'use client';

/* eslint-disable @next/next/no-img-element -- remote Wikimedia photos in a static export */
import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { PHOTOS, sized, type PhotoKey } from '../photos';
import styles from '../site.module.css';

interface Card {
  photo: PhotoKey;
  note: string;
  when: string;
  /** Resting place, as a share of the board, and tilt in degrees. */
  x: number;
  y: number;
  r: number;
}

const CARDS: Card[] = [
  {
    photo: 'ghats',
    note: 'Monsoon clouds over Panchgani',
    when: 'Bheed’s pick: a weekday',
    x: 2,
    y: 22,
    r: -7,
  },
  {
    photo: 'rann',
    note: 'The road to Dholavira, Rann of Kutch',
    when: 'Bheed’s pick: sunrise',
    x: 20,
    y: 4,
    r: 4,
  },
  {
    photo: 'champaner',
    note: 'A carved pillar, Jami Masjid, Champaner',
    when: 'Bheed’s pick: weekday morning',
    x: 38,
    y: 26,
    r: -3,
  },
  {
    photo: 'gir',
    note: 'An Asiatic lion in Gir National Park',
    when: 'Bheed’s pick: first safari slot',
    x: 56,
    y: 2,
    r: 6,
  },
  {
    photo: 'saputara',
    note: 'Saputara, in the Dang hills',
    when: 'Bheed’s pick: weekday morning',
    x: 72,
    y: 24,
    r: -5,
  },
  {
    photo: 'seaLink',
    note: 'The Bandra-Worli Sea Link at sunset',
    when: 'Bheed’s pick: before 5 PM',
    x: 10,
    y: 52,
    r: 3,
  },
  {
    photo: 'ellora',
    note: 'Kailasa temple, Ellora',
    when: 'Bheed’s pick: at opening',
    x: 46,
    y: 50,
    r: -6,
  },
];

/** On phones the cards sit in two loose columns so every caption can be read. */
const PHONE_SPOTS: [number, number][] = [
  [0, 0],
  [50, 3],
  [1, 26],
  [49, 29],
  [0, 52],
  [50, 55],
  [25, 77],
];

function usePhone(): boolean {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 860px)');
    const on = () => setPhone(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
}

/** A pile of postcards from quiet hours. Drag them around; the last one touched comes to the top. */
export function Postcards() {
  const board = useRef<HTMLDivElement>(null);
  const [order, setOrder] = useState(CARDS.map((_, i) => i));
  const phone = usePhone();

  function lift(i: number) {
    setOrder((o) => [...o.filter((n) => n !== i), i]);
  }

  return (
    <section className={`${styles.section} ${styles.light}`} aria-labelledby="postcards-title">
      <div className={`${styles.head} ${styles.headCenter}`}>
        <div>
          <h2 id="postcards-title" className={styles.title}>
            Postcards from the quiet side.
          </h2>
          <p className={styles.lede}>
            Drag them around. Each one is a place across Gujarat and Maharashtra, with the time
            Bheed would send you.
          </p>
        </div>
      </div>
      <div ref={board} className={styles.board}>
        {CARDS.map((c, i) => {
          const spot = PHONE_SPOTS[i] ?? [c.x, c.y];
          return (
            <motion.figure
              key={`${c.photo}-${phone ? 'p' : 'd'}`}
              className={styles.postcard}
              style={{
                left: phone ? `${spot[0]}%` : `min(${c.x}%, calc(100% - var(--card-w)))`,
                top: `${phone ? spot[1] : c.y}%`,
                rotate: phone ? c.r / 2 : c.r,
                zIndex: order.indexOf(i) + 1,
              }}
              drag
              dragConstraints={board}
              dragElastic={0.15}
              dragMomentum
              whileDrag={{ scale: 1.06, rotate: 0, cursor: 'grabbing' }}
              whileHover={{ scale: 1.03 }}
              onPointerDown={() => lift(i)}
              initial={{ opacity: 0, y: 60 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
            >
              <img
                src={sized(PHOTOS[c.photo].src, 500)}
                alt={PHOTOS[c.photo].alt}
                draggable={false}
              />
              <figcaption>
                <span>{c.note}</span>
                <small>— {c.when}</small>
              </figcaption>
            </motion.figure>
          );
        })}
      </div>
    </section>
  );
}

'use client';

/* eslint-disable @next/next/no-img-element -- remote Wikimedia photos in a static export */
import { AnimatePresence, motion, useMotionValue, useSpring } from 'framer-motion';
import Link from 'next/link';
import { useState, type MouseEvent } from 'react';
import { PHOTOS, sized, type PhotoKey } from '../photos';
import styles from '../site.module.css';

interface Feature {
  name: string;
  body: string;
  tags: string[];
  photo: PhotoKey;
}

const FEATURES: Feature[] = [
  {
    name: 'Explore',
    body: 'Heritage, temples, sea faces and hidden gems, each with photos, history and how full it is right now.',
    tags: ['13 Gujarat cities', 'Mumbai'],
    photo: 'champaner',
  },
  {
    name: 'Plan',
    body: 'Say where you’re going. Bheed weighs local train, bus, cab, bike and walking, and hands back one clear answer.',
    tags: ['One answer', 'Door to door'],
    photo: 'local',
  },
  {
    name: 'Spread',
    body: 'If everyone heard “4:40”, the 4:40 would become the rush. Bheed shares people across all the good times.',
    tags: ['Anti-herd', 'Stays true'],
    photo: 'marineEvening',
  },
  {
    name: 'Map',
    body: 'A live heat map of the city: stations, markets and sights glowing from quiet green to packed red.',
    tags: ['Live', 'Every half hour'],
    photo: 'mumbaiNight',
  },
  {
    name: 'Reels',
    body: 'Real Instagram reels of places most maps miss, from the people who filmed them. Watch one, then go before the crowd does.',
    tags: ['Instagram', 'Hidden gems'],
    photo: 'saputara',
  },
  {
    name: 'Report',
    body: 'Tell Bheed how full your train or place really was. Every report sharpens the next person’s forecast.',
    tags: ['From riders', 'No login'],
    photo: 'gir',
  },
];

/** What Bheed does, one feature per line in big type. A photo follows the pointer on desktop. */
export function Features() {
  const [hover, setHover] = useState<number | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 300, damping: 30 });
  const sy = useSpring(y, { stiffness: 300, damping: 30 });

  function move(e: MouseEvent<HTMLElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    x.set(e.clientX - box.left);
    y.set(e.clientY - box.top);
  }

  const shown = hover === null ? null : FEATURES[hover];

  return (
    <section className={`${styles.section} ${styles.dark}`} aria-labelledby="features-title">
      <div className={styles.head}>
        <div>
          <h2 id="features-title" className={styles.title}>
            Six ways out of the crowd.
          </h2>
          <p className={styles.lede}>
            One app for the trip and the place at the end of it, on the web and on Android, in English,
            हिन्दी, मराठी and ગુજરાતી.
          </p>
        </div>
        <Link href="/app/" className={`${styles.btn} ${styles.btnRed}`}>
          Open the app
        </Link>
      </div>
      <ul className={styles.features} onMouseMove={move} onMouseLeave={() => setHover(null)}>
        {FEATURES.map((f, i) => (
          <li key={f.name} onMouseEnter={() => setHover(i)}>
            <Link href="/app/" className={styles.featureRow}>
              <h3>{f.name}</h3>
              <div className={styles.featureText}>
                <p>{f.body}</p>
                <p className={styles.pills}>
                  {f.tags.map((tag, n) => (
                    <em key={tag} className={n === 0 ? styles.pillOutline : undefined}>
                      {tag}
                    </em>
                  ))}
                </p>
              </div>
              <span className={styles.arrow} aria-hidden="true">
                →
              </span>
            </Link>
          </li>
        ))}
        <AnimatePresence>
          {shown ? (
            <motion.div
              className={styles.featurePeek}
              style={{ left: sx, top: sy }}
              initial={{ opacity: 0, scale: 0.7, rotate: -6 }}
              animate={{ opacity: 1, scale: 1, rotate: -3 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.25 }}
              aria-hidden="true"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.img
                  key={shown.photo}
                  src={sized(PHOTOS[shown.photo].src, 500)}
                  alt=""
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                />
              </AnimatePresence>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </ul>
    </section>
  );
}

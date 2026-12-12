'use client';

import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { APK_URL } from '@/lib/links';
import styles from './storyline.module.css';

type Tab = 'explore' | 'plan' | 'map' | 'reels' | 'more';

interface Scene {
  time: string;
  glyph: string;
  tag: string;
  title: string;
  body: string;
  tab: Tab;
}

/** One ordinary Mumbai Sunday, scene by scene. */
const SCENES: Scene[] = [
  {
    time: '9:00 AM',
    glyph: '☕',
    tag: 'The problem',
    title: 'Sunday in Mumbai. You want to watch the sunset at Marine Drive.',
    body: 'So does half the city, and most of them will leave home at the same time you do. The local turns into a crush, the promenade fills up, and nobody warns you until you’re in it.',
    tab: 'explore',
  },
  {
    time: '9:05 AM',
    glyph: '🗺️',
    tag: 'Explore',
    title: 'Bheed shows how full every place is before you leave.',
    body: 'Beaches, sea faces, temples, parks and markets, each with photos, history and a crowd forecast for every half hour of the day. Quiet places stand out on the list.',
    tab: 'explore',
  },
  {
    time: '9:10 AM',
    glyph: '🎟️',
    tag: 'Plan',
    title: 'Say where you’re going. Get a ticket back.',
    body: 'Andheri to Marine Drive, by local, bus, cab, bike or on foot. Bheed compares them all and hands you one clear answer: take the 4:40 PM Western line local, seats likely, and the promenade will still have room when you get there.',
    tab: 'plan',
  },
  {
    time: 'The twist',
    glyph: '✦',
    tag: 'Anti-herd',
    title: 'It doesn’t tell everyone the same time.',
    body: 'If every person heard “4:40”, the 4:40 local would become the new rush. So Bheed shares people out across all the good times, in proportion to the room each one has left. The forecast stays true because Bheed plans around its own advice.',
    tab: 'plan',
  },
  {
    time: '1:30 PM',
    glyph: '🎞️',
    tag: 'Reels',
    title: 'Before the sunset, somewhere most people walk past.',
    body: 'Swipe through real Instagram reels of hidden corners, like the old stone steps of Banganga Tank. Each reel credits who filmed it and has buttons for directions and saving.',
    tab: 'reels',
  },
  {
    time: '5:30 PM',
    glyph: '🧭',
    tag: 'Map',
    title: 'Drag the clock and watch the crowd move.',
    body: 'The live map shows the city’s crowd as heat. Slide through the evening and Dadar, Bandra and Churchgate light up and fade, so you can head for the calm part of town.',
    tab: 'map',
  },
  {
    time: '7:12 PM',
    glyph: '📯',
    tag: 'Report',
    title: 'Two taps on the local home.',
    body: 'Seat, standing or packed. Your report corrects the forecast for the next person, with no login and nothing that identifies you.',
    tab: 'more',
  },
];

const LEVEL = {
  quiet: { label: 'Quiet', color: '#4c7a3b' },
  seats: { label: 'Seats likely', color: '#4c7a3b' },
  busy: { label: 'Busy', color: '#c8642c' },
  packed: { label: 'Packed', color: '#a3271c' },
} as const;

const SUNDAY = [
  0.12, 0.16, 0.22, 0.3, 0.36, 0.34, 0.3, 0.32, 0.4, 0.55, 0.72, 0.9, 0.97, 0.85, 0.6, 0.4,
];
const HERD_SPREAD = [34, 42, 40, 38, 30];

/* ---------- The app, drawn as phone screens ---------- */

const TAB_ICONS: { id: Tab; label: string; glyph: string }[] = [
  { id: 'explore', label: 'Explore', glyph: '◎' },
  { id: 'plan', label: 'Plan', glyph: '⇄' },
  { id: 'map', label: 'Map', glyph: '▦' },
  { id: 'reels', label: 'Reels', glyph: '✇' },
  { id: 'more', label: 'More', glyph: '⋯' },
];

function AppChrome({ tab, children, dark }: { tab: Tab; children: ReactNode; dark?: boolean }) {
  return (
    <div className={`${styles.app} ${dark ? styles.appDark : ''}`}>
      <div className={styles.appHead}>
        <span className={styles.seal}>ભ</span>
        <span className={styles.appWord}>Bheed</span>
        <span className={styles.cityTag}>
          <i />
          Mumbai ▾
        </span>
      </div>
      <div className={styles.appBody}>{children}</div>
      <div className={styles.appTabs}>
        {TAB_ICONS.map((t) => (
          <span key={t.id} className={t.id === tab ? styles.appTabOn : undefined}>
            <b>{t.glyph}</b>
            {t.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function Bars({ values, peak }: { values: number[]; peak?: number }) {
  return (
    <div className={styles.bars}>
      {values.map((v, i) => (
        <i
          key={i}
          style={{
            height: `${v * 100}%`,
            background:
              v > 0.75 ? '#a3271c' : v > 0.5 ? '#c8642c' : v > 0.3 ? '#d4922a' : '#4c7a3b',
          }}
          className={i === peak ? styles.barPeak : undefined}
        />
      ))}
    </div>
  );
}

function Screen({ i }: { i: number }) {
  const scene = SCENES[i] as Scene;
  switch (i) {
    case 0:
      return (
        <AppChrome tab={scene.tab}>
          <div className={styles.mPhoto}>
            <span className={styles.mGlass}>Sea face</span>
            <strong>Marine Drive</strong>
          </div>
          <p className={styles.mKicker}>Crowd today · Sunday</p>
          <Bars values={SUNDAY} peak={12} />
          <p className={styles.mAxis}>
            <span>10 AM</span>
            <span>2 PM</span>
            <span>6 PM</span>
          </p>
          <p className={styles.mAlert}>● Packed at sunset, 6:00 PM</p>
        </AppChrome>
      );
    case 1:
      return (
        <AppChrome tab={scene.tab}>
          <p className={styles.mKicker}>☕ Good morning · Sunday</p>
          <p className={styles.mTitle}>
            Discover <em>Mumbai</em>
          </p>
          <div className={styles.mTicker}>📯 Right now ✦ Juhu Beach — busy ✦ Bandstand — quiet</div>
          {(
            [
              ['Marine Drive', 'busy', '🌊'],
              ['Juhu Beach', 'packed', '🏖️'],
              ['Bandstand, Bandra', 'quiet', '🌅'],
              ['Siddhivinayak Temple', 'busy', '🛕'],
              ['Sanjay Gandhi National Park', 'quiet', '🌳'],
            ] as const
          ).map(([name, level, icon]) => (
            <p key={name} className={styles.mRow}>
              <i>{icon}</i>
              <span>{name}</span>
              <b style={{ color: LEVEL[level].color }}>● {LEVEL[level].label}</b>
            </p>
          ))}
        </AppChrome>
      );
    case 2:
      return (
        <AppChrome tab={scene.tab}>
          <p className={styles.mKicker}>Andheri → Marine Drive</p>
          <div className={styles.mVerdict}>
            <strong>Good time to go</strong>
            <span>The promenade should have room when you get there.</span>
          </div>
          <div className={styles.mTicket}>
            <span>BHEED · LOCAL TRAIN</span>
            <strong>Leave 4:40 PM 🚆</strong>
            <span>Western line · seats likely</span>
            <i>4:40</i>
          </div>
          <p className={styles.mNote}>✓ 50 minutes ahead of the sunset crush</p>
        </AppChrome>
      );
    case 3:
      return (
        <AppChrome tab={scene.tab}>
          <p className={styles.mKicker}>100 people · 5 good locals</p>
          <p className={styles.mTitle}>Spread, not herded.</p>
          <div className={styles.herd}>
            {['4:10', '4:25', '4:40', '4:55', '5:10'].map((slot, n) => (
              <div key={slot}>
                {/* Everyone piles onto 4:40, then Bheed shares them out. */}
                <motion.span
                  initial={{ height: n === 2 ? '92%' : '8%' }}
                  animate={{ height: `${HERD_SPREAD[n]}%` }}
                  transition={{ delay: 0.7, duration: 1.3, ease: [0.22, 1, 0.36, 1] }}
                />
                <small>{slot}</small>
              </div>
            ))}
          </div>
          <p className={styles.mNote}>Every train has room. Nobody waits.</p>
        </AppChrome>
      );
    case 4:
      return (
        <AppChrome tab={scene.tab}>
          <p className={styles.mKicker}>🎞️ Reels from travellers</p>
          <div className={styles.film}>
            <div className={styles.filmFrame}>
              <small>Instagram reel</small>
              <span>▶</span>
            </div>
          </div>
          <p className={styles.mTitle} style={{ fontSize: '1.3rem', textAlign: 'center' }}>
            Banganga Tank, Malabar Hill
          </p>
          <p className={styles.mChips}>
            <span>♡ Save</span>
            <span>🧭 Directions</span>
            <span>↗ Instagram</span>
          </p>
        </AppChrome>
      );
    case 5:
      return (
        <AppChrome tab={scene.tab}>
          <p className={styles.mKicker}>Crowd map · 5:30 PM</p>
          <div className={styles.map}>
            {(
              [
                [58, 18, 0.5, 'Andheri'],
                [42, 40, 0.9, 'Bandra'],
                [56, 58, 1, 'Dadar'],
                [36, 82, 0.8, 'Churchgate'],
                [78, 46, 0.3, 'Ghatkopar'],
              ] as const
            ).map(([x, y, heat, label]) => (
              <span key={label} className={styles.mapSpot} style={{ left: `${x}%`, top: `${y}%` }}>
                <i style={{ scale: String(0.6 + heat * 0.6), opacity: 0.5 + heat * 0.45 }} />
                <small>{label}</small>
              </span>
            ))}
          </div>
          <div className={styles.slider}>
            <b style={{ left: '40%' }} />
          </div>
          <p className={styles.mAxis}>
            <span>4 PM</span>
            <span>6 PM</span>
            <span>8 PM</span>
          </p>
        </AppChrome>
      );
    default:
      return (
        <AppChrome tab={scene.tab}>
          <p className={styles.mKicker}>Western line · Dadar → Andheri</p>
          <p className={styles.mTitle}>How full is your train?</p>
          {(
            [
              ['Seat', '#4c7a3b', '#f6ead2'],
              ['Standing', '#d4922a', '#2a1f16'],
              ['Packed', '#a3271c', '#f6ead2'],
            ] as const
          ).map(([label, bg, fg]) => (
            <p key={label} className={styles.mReport} style={{ background: bg, color: fg }}>
              {label}
            </p>
          ))}
          <p className={styles.mToast}>✓ Thanks. The next person’s forecast just got better.</p>
        </AppChrome>
      );
  }
}

function Phone({ i }: { i: number }) {
  return (
    <div className={styles.phone}>
      <div className={styles.phoneScreen}>
        <AnimatePresence mode="wait">
          <motion.div
            key={i}
            className={styles.phoneInner}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <Screen i={i} />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/** The day, told scene by scene, with a phone beside it showing what Bheed does at each step. */
export function Storyline() {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.i));
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    for (const child of Array.from(el.children)) observer.observe(child);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="storyline" className={styles.storyline} aria-labelledby="storyline-title">
      <header className={styles.head}>
        <p className={styles.kicker}>❦ The story in one day ❦</p>
        <h2 id="storyline-title" className={styles.title}>
          A Sunday in <em>Mumbai.</em>
        </h2>
        <p className={styles.lede}>
          What Bheed does, told through one ordinary day out: the crowd you would have walked into,
          and how you skipped it.
        </p>
      </header>

      <div className={styles.grid}>
        <div className={styles.stickyCol} aria-hidden="true">
          <Phone i={active} />
          <div className={styles.progress}>
            {SCENES.map((s, n) => (
              <span key={s.tag} className={n === active ? styles.progressOn : undefined} />
            ))}
          </div>
        </div>

        <ol ref={list} className={styles.scenes}>
          {SCENES.map((s, n) => (
            <li
              key={s.tag}
              data-i={n}
              className={`${styles.scene} ${n === active ? styles.sceneOn : ''}`}
            >
              <p className={styles.sceneTime}>
                <span aria-hidden="true">{s.glyph}</span> {s.time} <b>· {s.tag}</b>
              </p>
              <h3>{s.title}</h3>
              <p className={styles.sceneBody}>{s.body}</p>
              <div className={styles.inlinePhone} aria-hidden="true">
                <Phone i={n} />
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className={styles.ending}>
        <p className={styles.kicker}>❦ The end of the day ❦</p>
        <h2 className={styles.title}>
          Everyone had the same idea. <em>You had a better one.</em>
        </h2>
        <p className={styles.lede}>
          The Mumbai planner further down this page runs on real data, and the app covers 13 cities
          across Gujarat, on the web and on Android.
        </p>
        <div className={styles.cta}>
          <Link href="/app/" className="btn btn-red">
            Open Bheed
          </Link>
          <a href={APK_URL} className="btn" download>
            ⬇ Android app
          </a>
        </div>
      </div>
    </section>
  );
}

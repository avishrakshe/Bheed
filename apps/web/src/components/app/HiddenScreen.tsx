'use client';

import { motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useSaved } from '@/lib/places';
import {
  CURATED_REELS,
  mapsSearchUrl,
  reelEmbedUrl,
  reelsFor,
  reelUrl,
  shortcodeOf,
  type CuratedReel,
} from '@/lib/reels';
import styles from './app.module.css';

/** Instagram's embed: a 54 px creator bar, the reel at 4:5, then a 44 px "View more" bar. */
const EMBED_HEAD = 54;
const EMBED_FOOT = 44;
const EMBED_RATIO = 1.25;
/** Room under the player for the title, credit and buttons. */
const CAPTION = 150;
const LIVE_TAG = 'hiddengemsofgujarat';
/** Space kept clear at the bottom for the floating tab bar and the note under the feed. */
const TAB_BAR = 118;

interface City {
  id: string;
  name: string;
}

/** Index of the slide that fills most of the scroller, and the size of one slide. */
function useFeed(count: number) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.i));
        }
      },
      { root: el, threshold: 0.6 },
    );
    for (const child of Array.from(el.children)) observer.observe(child);
    // Fill the screen from the feed's top down to just above the floating tab bar.
    const fit = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      el.style.height = `${Math.max(440, window.innerHeight - top - TAB_BAR)}px`;
    };
    fit();
    window.addEventListener('resize', fit);
    const resize = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    resize.observe(el);
    return () => {
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [count]);
  return { root, active, size };
}

/** Widest player that still leaves room for the caption inside one slide. */
function playerWidth({ w, h }: { w: number; h: number }): number {
  const byWidth = w - 24;
  const byHeight = (h - CAPTION - EMBED_HEAD - EMBED_FOOT - 24) / EMBED_RATIO;
  return Math.max(220, Math.floor(Math.min(byWidth, byHeight, 420)));
}

function ReelSlide({
  reel,
  i,
  mounted,
  width,
  cityName,
  onOpen,
}: {
  reel: CuratedReel;
  i: number;
  mounted: boolean;
  width: number;
  cityName: string | null;
  onOpen: (id: string) => void;
}) {
  const { t } = useI18n();
  const { isSaved, toggle } = useSaved();
  const [loaded, setLoaded] = useState(false);
  const saveId = `reel:${reel.code}`;
  const saved = isSaved(saveId);
  const height = Math.round(EMBED_HEAD + width * EMBED_RATIO + EMBED_FOOT);

  return (
    <article className={styles.slide} data-i={i} aria-label={reel.title}>
      <div className={styles.reelFrame} style={{ width, height }}>
        {!loaded ? (
          <div className={styles.reelLoading} aria-hidden="true">
            {t('reels.loading')}
          </div>
        ) : null}
          {mounted ? (
            <iframe
              src={reelEmbedUrl(reel.code)}
              title={t('reels.frameTitle', { creator: reel.creator })}
              width={width}
              height={height + 200}
              scrolling="no"
              allow="autoplay; encrypted-media; picture-in-picture; clipboard-write; web-share"
              allowFullScreen
              loading="lazy"
              onLoad={() => setLoaded(true)}
              style={{ opacity: loaded ? 1 : 0 }}
            />
          ) : null}
      </div>

      <div className={styles.reelCaption}>
        <span className={styles.reelPlace}>📍 {cityName ?? t('hidden.gujarat')}</span>
        <h2>{reel.title}</h2>
        <span className={styles.reelBy}>
          {t('reels.by')}{' '}
          <a href={`https://www.instagram.com/${reel.creator}/`} target="_blank" rel="noreferrer">
            @{reel.creator}
          </a>
        </span>
        <div className={styles.reelActions}>
          <motion.button
            type="button"
            whileTap={{ scale: 0.86 }}
            className={saved ? styles.reelOn : undefined}
            aria-pressed={saved}
            onClick={() => toggle(saveId)}
          >
            <i>{saved ? '♥' : '♡'}</i>
            {saved ? t('place.saved') : t('place.save')}
          </motion.button>
          {reel.placeId ? (
            <button type="button" onClick={() => onOpen(reel.placeId as string)}>
              <i>📜</i>
              {t('hidden.details')}
            </button>
          ) : null}
          {reel.maps ? (
            <a href={mapsSearchUrl(reel.maps)} target="_blank" rel="noreferrer">
              <i>🧭</i>
              {t('place.directions')}
            </a>
          ) : null}
          <a href={reelUrl(reel.code)} target="_blank" rel="noreferrer">
            <i>↗</i>
            Instagram
          </a>
        </div>
      </div>
    </article>
  );
}

/** Live hashtag reels from the API, when an Instagram Graph token is configured there. */
function useLiveReels(): CuratedReel[] {
  const [live, setLive] = useState<CuratedReel[]>([]);
  useEffect(() => {
    let cancelled = false;
    api
      .reels(LIVE_TAG)
      .then((res) => {
        if (cancelled || !res.configured) return;
        const known = new Set(CURATED_REELS.map((r) => r.code));
        const reels: CuratedReel[] = [];
        for (const r of res.reels) {
          const code = shortcodeOf(r.permalink);
          if (!code || known.has(code) || r.mediaType !== 'VIDEO') continue;
          known.add(code);
          const title = r.caption.split('\n')[0]?.trim().slice(0, 80) || `#${LIVE_TAG}`;
          reels.push({ code, creator: '', title, cityId: null });
        }
        setLive(reels.slice(0, 20));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return live;
}

export function HiddenScreen({
  cityId,
  cities,
  onOpen,
}: {
  cityId: string;
  cities: City[];
  onOpen: (id: string) => void;
}) {
  const { t } = useI18n();
  const live = useLiveReels();
  const [onlyHere, setOnlyHere] = useState(false);
  const cityName = (id: string | null) => cities.find((c) => c.id === id)?.name ?? null;
  const here = CURATED_REELS.filter((r) => r.cityId === cityId).length;
  const reels = useMemo(() => {
    const ordered = reelsFor(cityId, [...CURATED_REELS, ...live]);
    return onlyHere ? ordered.filter((r) => r.cityId === cityId) : ordered;
  }, [cityId, live, onlyHere]);
  const { root, active, size } = useFeed(reels.length);
  const width = playerWidth(size);

  useEffect(() => {
    root.current?.scrollTo({ top: 0 });
  }, [cityId, onlyHere, root]);

  return (
    <section className={styles.reelsScreen} aria-labelledby="reels-title">
      <div className={styles.reelsTop}>
        <span className={styles.kicker}>{t('reels.kicker')}</span>
        <h1 id="reels-title" className={styles.screenTitle}>
          {t('reels.title')} <em>{t('reels.titleAccent')}</em>
        </h1>
        <p className={styles.subtitle}>{t('reels.subtitle')}</p>
        <div className={styles.chips} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={!onlyHere}
            className={`${styles.chip} ${!onlyHere ? styles.chipOn : ''}`}
            onClick={() => setOnlyHere(false)}
          >
            🗺️ {t('reels.all', { n: CURATED_REELS.length + live.length })}
          </button>
          {here > 0 ? (
            <button
              type="button"
              role="tab"
              aria-selected={onlyHere}
              className={`${styles.chip} ${onlyHere ? styles.chipOn : ''}`}
              onClick={() => setOnlyHere(true)}
            >
              📍 {t('reels.near', { city: cityName(cityId) ?? '', n: here })}
            </button>
          ) : null}
        </div>
      </div>
      <div ref={root} className={styles.reels}>
        {reels.map((reel, i) => (
          <ReelSlide
            key={reel.code}
            reel={reel}
            i={i}
            mounted={Math.abs(i - active) <= 1}
            width={width}
            cityName={cityName(reel.cityId)}
            onOpen={onOpen}
          />
        ))}
      </div>
      <p className={styles.reelsNote}>{t('reels.note')}</p>
    </section>
  );
}

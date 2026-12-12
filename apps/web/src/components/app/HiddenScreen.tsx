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

/**
 * Instagram's embed: a 54 px creator bar, a 4:5 media box, then a 44 px "View more on
 * Instagram" bar. A 9:16 reel fills the media box's height, which leaves black bars on
 * both sides. The card is cut to the video alone: the iframe is shifted up past the
 * creator bar and sideways past the bars. The creator is credited under the reel.
 */
const EMBED_HEAD = 54;
const EMBED_RATIO = 1.25;
/** Width of a 9:16 video inside the media box, as a share of the embed's width. */
const VIDEO_SHARE = (EMBED_RATIO * 9) / 16;
/**
 * Instagram lays the embed out for widths from 326 px to 540 px, so it is always laid out
 * at this width and scaled to fit the slide.
 */
const EMBED_W = 400;
/** Room under the player for the place, title and buttons, plus the gaps around them. */
const CAPTION = 128;
const LIVE_TAG = 'hiddengemsofgujarat';
/** Space kept clear at the bottom for the floating tab bar. */
const TAB_BAR = 96;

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

interface Player {
  /** Size of the visible card: the video alone. */
  cardW: number;
  cardH: number;
  /** How much the embed is scaled, and where it sits so only the video shows. */
  scale: number;
  left: number;
  top: number;
}

/** Largest 9:16 card that fits one slide together with its caption, so nothing is cut off. */
function player({ w, h }: { w: number; h: number }): Player {
  const videoH = EMBED_W * EMBED_RATIO;
  const videoW = EMBED_W * VIDEO_SHARE;
  const target = Math.max(240, Math.min(h - CAPTION, ((w - 32) * 16) / 9));
  const scale = target / videoH;
  // Two pixels in from every edge, so no sliver of the black bars shows.
  const inset = 2;
  return {
    cardW: Math.floor(videoW * scale) - inset * 2,
    cardH: Math.floor(videoH * scale) - inset * 2,
    scale,
    left: -(((EMBED_W - videoW) / 2) * scale + inset),
    top: -(EMBED_HEAD * scale + inset),
  };
}

function ReelSlide({
  reel,
  i,
  mounted,
  size,
  cityName,
  onOpen,
}: {
  reel: CuratedReel;
  i: number;
  mounted: boolean;
  size: Player;
  cityName: string | null;
  onOpen: (id: string) => void;
}) {
  const { t } = useI18n();
  const { isSaved, toggle } = useSaved();
  const [loaded, setLoaded] = useState(false);
  const saveId = `reel:${reel.code}`;
  const saved = isSaved(saveId);

  return (
    <article className={styles.slide} data-i={i} aria-label={reel.title}>
      <div className={styles.reelFrame} style={{ width: size.cardW, height: size.cardH }}>
        {!loaded ? (
          <div className={styles.reelLoading} aria-hidden="true">
            {t('reels.loading')}
          </div>
        ) : null}
        {mounted ? (
          <iframe
            src={reelEmbedUrl(reel.code)}
            title={t('reels.frameTitle', { creator: reel.creator })}
            width={EMBED_W}
            height={Math.round(EMBED_HEAD + EMBED_W * EMBED_RATIO + 240)}
            scrolling="no"
            allow="autoplay; encrypted-media; picture-in-picture; clipboard-write; web-share"
            allowFullScreen
            loading="lazy"
            onLoad={() => setLoaded(true)}
            style={{
              opacity: loaded ? 1 : 0,
              left: size.left,
              top: size.top,
              transform: `scale(${size.scale})`,
              transformOrigin: '0 0',
            }}
          />
        ) : null}
      </div>

      <div className={styles.reelCaption}>
        <span className={styles.reelBy}>
          <b className={styles.reelPlace}>📍 {cityName ?? t('hidden.gujarat')}</b>
          {reel.creator ? (
            <>
              {' · '}
              <a
                href={`https://www.instagram.com/${reel.creator}/`}
                target="_blank"
                rel="noreferrer"
              >
                @{reel.creator}
              </a>
            </>
          ) : null}
        </span>
        <h2>{reel.title}</h2>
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
  const fit = player(size);

  useEffect(() => {
    root.current?.scrollTo({ top: 0 });
  }, [cityId, onlyHere, root]);

  return (
    <section className={styles.reelsScreen} aria-labelledby="reels-title">
      <div className={styles.reelsTop}>
        <h1 id="reels-title" className={styles.screenTitle}>
          {t('reels.title')} <em>{t('reels.titleAccent')}</em>
        </h1>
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
            size={fit}
            cityName={cityName(reel.cityId)}
            onOpen={onOpen}
          />
        ))}
      </div>
    </section>
  );
}

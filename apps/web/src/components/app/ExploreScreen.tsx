'use client';

import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight, ChevronRight, Compass, LocateFixed, Search } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Loading } from '@/components/ui/States';
import type { MapResponse, PlacesResponse } from '@/lib/api';
import { LEVEL_COLOR, pct } from '@/lib/format';
import { useI18n, type Lang } from '@/lib/i18n';
import { CATEGORIES } from '@/lib/places';
import { regionOf } from '@/lib/region';
import type { LiveLocation } from '@/lib/useLiveLocation';
import styles from './app.module.css';
import { Crowd, nowByPlace, type CrowdNow } from './Crowd';
import { KindIcon } from './icons';
import { reveal, revealAt } from './motion';
import { LocationPrompt, NearYou } from './NearYou';
import { PlacePhoto } from './PlacePhoto';
import { SectionHead } from './SectionHead';

type Place = PlacesResponse['places'][number];

/** Lesser-known places in the carousel; the filter of the same name has them all. */
const LESSER_SHOWN = 12;
const LESSER = 'lesser';

const LOCALE: Record<Lang, string> = { en: 'en-IN', gu: 'gu-IN', hi: 'hi-IN', mr: 'mr-IN' };

/** The featured place: a full-bleed photo that drifts slower than the page (parallax). */
function Hero({
  place,
  now,
  label,
  name,
  onOpen,
}: {
  place: Place;
  now: CrowdNow | undefined;
  label: string;
  name: string;
  onOpen: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLButtonElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-9%', '9%']);
  const textY = useTransform(scrollYProgress, [0.4, 1], ['0%', '-30%']);
  return (
    <motion.button
      ref={ref}
      type="button"
      className={styles.hero}
      onClick={onOpen}
      whileTap={{ scale: 0.985 }}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.span className={styles.heroPhoto} style={{ y }}>
        <PlacePhoto src={place.photo?.large} alt="" kind={place.kind} eager />
      </motion.span>
      <span className={styles.heroTop}>
        <span className={styles.heroLabel}>{label}</span>
        <Crowd now={now} onPhoto />
      </span>
      <motion.span className={styles.heroText} style={{ y: textY }}>
        <span className={styles.heroKind}>
          <KindIcon kind={place.kind} size={15} />
          {t(`kind.${place.kind}`)}
        </span>
        <span className={styles.heroName}>{name}</span>
      </motion.span>
      <span className={styles.heroGo} aria-hidden="true">
        <ArrowUpRight size={22} strokeWidth={2} />
      </span>
    </motion.button>
  );
}

export function ExploreScreen({
  cityId,
  cityName,
  places,
  map,
  location,
  nearMaps,
  nearCity,
  onNearCity,
  onOpen,
  onReels,
}: {
  cityId: string;
  cityName: string;
  places: PlacesResponse | null;
  map: MapResponse | null;
  location: LiveLocation;
  /** Forecasts of the cities around the person, this one included. */
  nearMaps: MapResponse[];
  /** The person's nearest city, when another one is on screen. */
  nearCity: string | null;
  onNearCity: () => void;
  onOpen: (id: string) => void;
  onReels: () => void;
}) {
  const { t, lang } = useI18n();
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const now = useMemo(() => nowByPlace(map), [map]);
  const today = useMemo(() => new Date(), []);

  const all = useMemo(
    () =>
      (places?.places ?? [])
        .filter((p) => p.kind !== 'station')
        .sort(
          (a, b) =>
            b.popularity - a.popularity || Number(Boolean(b.photo)) - Number(Boolean(a.photo)),
        ),
    [places],
  );

  const filtered = useMemo(() => {
    const kinds = CATEGORIES.find((c) => c.id === category)?.kinds ?? null;
    const q = query.trim().toLowerCase();
    return all.filter(
      (p) =>
        (!kinds || kinds.includes(p.kind)) &&
        (category !== LESSER || p.hidden) &&
        (!q || p.name.toLowerCase().includes(q) || (p.nameGu ?? '').includes(q)),
    );
  }, [all, category, query]);

  const name = (p: Place) => (lang === 'gu' && p.nameGu ? p.nameGu : p.name);
  const featured = filtered.find((p) => p.photo) ?? null;
  const mustSee = filtered.filter((p) => p.photo && p !== featured).slice(0, 10);
  const quiet = filtered
    .filter((p) => {
      const n = now.get(p.id);
      return n?.open && n.occ < 0.45 && p.photo;
    })
    .slice(0, 10);
  const lesser = all.filter((p) => p.hidden);
  // Only the filters this city has places for: Mumbai has no stepwells, for example.
  const categories = [
    ...CATEGORIES.filter((c) => !c.kinds || all.some((p) => c.kinds?.includes(p.kind))),
    ...(lesser.length > 0 ? [{ id: LESSER, key: 'explore.cat.lesser' as const }] : []),
  ];
  const listed = showAll ? filtered : filtered.slice(0, 12);
  const browsing = category !== 'all' || query.trim() !== '';
  const ticker = all.filter((p) => now.get(p.id)?.open).slice(0, 8);

  const dateLine = today.toLocaleDateString(LOCALE[lang], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const [before, after] = t('explore.title', { city: '\u0000' }).split('\u0000');

  if (!places) return <Loading label={t('state.loading')} lines={6} />;

  const tickerItems = (copy: boolean) =>
    ticker.map((p) => {
      const n = now.get(p.id);
      return (
        <button
          key={`${copy ? 'b' : 'a'}-${p.id}`}
          type="button"
          tabIndex={copy ? -1 : undefined}
          onClick={() => onOpen(p.id)}
        >
          {name(p)}
          <i style={{ background: LEVEL_COLOR[n?.level ?? 'seats_likely'] }} />
          <b>{t(`street.${n?.level ?? 'seats_likely'}`)}</b>
        </button>
      );
    });

  return (
    <section className={styles.screen} aria-labelledby="explore-title">
      <motion.div
        className={styles.greeting}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <span className={styles.kicker}>
          {t(
            regionOf(cityId) === 'maharashtra' ? 'explore.greetingMaharashtra' : 'explore.greeting',
          )}{' '}
          <b aria-hidden="true">/</b> {dateLine}
        </span>
        <h1 id="explore-title" className={styles.screenTitle}>
          {before}
          <em>{cityName}</em>
          {after}
        </h1>
        <p className={styles.subtitle}>{t('explore.subtitle')}</p>
      </motion.div>

      <div className={styles.searchBox}>
        <Search size={19} strokeWidth={1.9} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('explore.search')}
          aria-label={t('explore.search')}
        />
      </div>

      <div className={styles.chips} role="tablist" aria-label={t('explore.search')}>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={category === c.id}
            className={`${styles.chip} ${category === c.id ? styles.chipOn : ''}`}
            onClick={() => setCategory(c.id)}
          >
            {category === c.id ? (
              <motion.span
                layoutId="chip-on"
                className={styles.chipPill}
                transition={{ type: 'spring', stiffness: 500, damping: 40 }}
              />
            ) : null}
            <span>{t(c.key)}</span>
          </button>
        ))}
      </div>

      {browsing ? null : !location.point ? (
        <LocationPrompt location={location} />
      ) : nearCity ? (
        <button type="button" className={`btn ${styles.nearSwitch}`} onClick={onNearCity}>
          <LocateFixed size={17} strokeWidth={2} aria-hidden="true" />
          {t('near.otherCity', { city: nearCity })}
        </button>
      ) : nearMaps.length > 0 ? (
        <NearYou maps={nearMaps} point={location.point} onOpen={onOpen} onReels={onReels} />
      ) : null}

      {ticker.length > 0 && !browsing ? (
        <motion.div
          className={styles.ticker}
          aria-label={t('explore.ticker', { city: cityName })}
          {...reveal}
        >
          <span className={styles.tickerLabel}>
            <i aria-hidden="true" />
            {t('city.live')}
          </span>
          <div className={styles.tickerTrack}>
            <span className={styles.tickerRun}>
              <span>{tickerItems(false)}</span>
              <span aria-hidden="true">{tickerItems(true)}</span>
            </span>
          </div>
        </motion.div>
      ) : null}

      {featured && !browsing ? (
        <Hero
          place={featured}
          now={now.get(featured.id)}
          label={t('explore.postcard', { city: cityName })}
          name={name(featured)}
          onOpen={() => onOpen(featured.id)}
        />
      ) : null}

      {quiet.length > 0 && !browsing ? (
        <div>
          <SectionHead title={t('explore.quietNow')} hint={t('explore.quietHint')} />
          <div className={`${styles.carousel} ${styles.carouselWide}`}>
            {quiet.map((p, i) => (
              <motion.button
                key={p.id}
                type="button"
                className={styles.placeCard}
                whileTap={{ scale: 0.97 }}
                onClick={() => onOpen(p.id)}
                {...revealAt(i, 'x')}
              >
                <span className={styles.cardPhoto}>
                  <PlacePhoto src={p.photo?.small} alt="" kind={p.kind} />
                  <span className={styles.cardBadge}>
                    <Crowd now={now.get(p.id)} onPhoto />
                  </span>
                </span>
                <span className={styles.cardName}>{name(p)}</span>
                <span className={styles.cardSub}>
                  {t(`kind.${p.kind}`)} <b aria-hidden="true">·</b> {pct(now.get(p.id)?.occ ?? 0)}
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      ) : null}

      {mustSee.length > 0 && !browsing ? (
        <div>
          <SectionHead title={t('explore.mustSee', { city: cityName })} />
          <div className={styles.carousel}>
            {mustSee.map((p, i) => (
              <motion.button
                key={p.id}
                type="button"
                className={styles.placeCard}
                whileTap={{ scale: 0.96 }}
                onClick={() => onOpen(p.id)}
                {...revealAt(i, 'x')}
              >
                <span className={`${styles.cardPhoto} ${styles.cardTall}`}>
                  <PlacePhoto src={p.photo?.small} alt="" kind={p.kind} />
                  <span className={styles.cardIndex} aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className={styles.cardOver}>
                    <span>
                      <KindIcon kind={p.kind} size={14} />
                      {t(`kind.${p.kind}`)}
                    </span>
                    <strong>{name(p)}</strong>
                  </span>
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      ) : null}

      {lesser.length > 0 && !browsing ? (
        <div>
          <SectionHead
            title={t('explore.lesser', { city: cityName })}
            hint={t('explore.lesserHint')}
            aside={
              <button
                type="button"
                className={styles.linkBtn}
                onClick={() => {
                  setCategory(LESSER);
                  window.scrollTo({ top: 0 });
                }}
              >
                {t('explore.seeAll', { n: lesser.length })}
                <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            }
          />
          <div className={`${styles.carousel} ${styles.carouselWide}`}>
            {lesser.slice(0, LESSER_SHOWN).map((p, i) => (
              <motion.button
                key={p.id}
                type="button"
                className={styles.placeCard}
                whileTap={{ scale: 0.97 }}
                onClick={() => onOpen(p.id)}
                {...revealAt(i, 'x')}
              >
                <span className={styles.cardPhoto}>
                  <PlacePhoto src={p.photo?.small} alt="" kind={p.kind} />
                  <span className={styles.cardOver}>
                    <span>
                      <KindIcon kind={p.kind} size={14} />
                      {t(`kind.${p.kind}`)}
                    </span>
                    <strong>{name(p)}</strong>
                  </span>
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      ) : null}

      <div>
        <SectionHead
          title={t('explore.all')}
          aside={<span className={styles.count}>{t('explore.count', { n: filtered.length })}</span>}
        />
        {filtered.length === 0 ? <p className={styles.hint}>{t('explore.none')}</p> : null}
        <ul className={styles.list}>
          {listed.map((p, i) => (
            <motion.li key={p.id} {...revealAt(i % 6)}>
              <button type="button" className={styles.listRow} onClick={() => onOpen(p.id)}>
                <span className={styles.rowThumb}>
                  <PlacePhoto src={p.photo?.small} alt="" kind={p.kind} />
                </span>
                <span className={styles.rowText}>
                  <strong>{name(p)}</strong>
                  <span>
                    {p.hidden ? <Compass size={12} strokeWidth={2} aria-hidden="true" /> : null}
                    {t(`kind.${p.kind}`)}
                  </span>
                </span>
                <Crowd now={now.get(p.id)} />
                <ChevronRight size={18} className={styles.chev} aria-hidden="true" />
              </button>
            </motion.li>
          ))}
        </ul>
        {!showAll && filtered.length > listed.length ? (
          <button type="button" className={`btn ${styles.more}`} onClick={() => setShowAll(true)}>
            {t('explore.count', { n: filtered.length - listed.length })} +
          </button>
        ) : null}
      </div>
    </section>
  );
}

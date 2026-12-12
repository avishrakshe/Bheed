'use client';

import { crowdLevel, inWindow, slotIndex, type CrowdLevel } from '@bheed/core';
import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { Loading } from '@/components/ui/States';
import type { MapResponse, PlacesResponse } from '@/lib/api';
import { LEVEL_COLOR, pct } from '@/lib/format';
import { useI18n, type Lang } from '@/lib/i18n';
import { CATEGORIES, KIND_ICON } from '@/lib/places';
import styles from './app.module.css';
import { PlacePhoto } from './PlacePhoto';

type Place = PlacesResponse['places'][number];

interface Now {
  occ: number;
  level: CrowdLevel;
  open: boolean;
}

const LOCALE: Record<Lang, string> = { en: 'en-IN', gu: 'gu-IN', hi: 'hi-IN', mr: 'mr-IN' };

/** Crowd right now per place, from the map forecast (first slot). */
function nowByPlace(map: MapResponse | null): Map<string, Now> {
  const out = new Map<string, Now>();
  if (!map) return out;
  const slot = map.slots[0] ?? '';
  for (const p of map.places) {
    const occ = p.occ[0] ?? 0;
    const open = !p.open || inWindow(slotIndex(slot), p.open);
    out.set(p.id, { occ, level: crowdLevel(occ), open });
  }
  return out;
}

/** An old-fashioned glyph for the time of day. */
function dayGlyph(hour: number): string {
  if (hour >= 5 && hour < 11) return '☕';
  if (hour >= 11 && hour < 16) return '☀️';
  if (hour >= 16 && hour < 20) return '🪔';
  return '🌙';
}

function LevelDot({ now }: { now: Now | undefined }) {
  const { t } = useI18n();
  if (!now) return null;
  if (!now.open) return <span className={styles.level}>{t('place.closedNow')}</span>;
  return (
    <span className={styles.level}>
      <i className={styles.dot} style={{ background: LEVEL_COLOR[now.level] }} />
      {t(`street.${now.level}`)}
    </span>
  );
}

/** A round post-office cancellation mark with the city and today's date. */
function Postmark({ city, date }: { city: string; date: string }) {
  const label = `${city.toUpperCase()} ✦ GUJARAT ✦ `;
  return (
    <span className={styles.postmark} aria-hidden="true">
      <svg viewBox="0 0 120 120" width="96" height="96">
        <defs>
          <path id="pm-ring" d="M60 60 m-41 0 a41 41 0 1 1 82 0 a41 41 0 1 1 -82 0" />
        </defs>
        <circle cx="60" cy="60" r="55" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="60" cy="60" r="31" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <text fontSize="11" fontWeight="700" letterSpacing="2.5" fill="currentColor">
          <textPath href="#pm-ring">{label + label}</textPath>
        </text>
        <text x="60" y="58" textAnchor="middle" fontSize="13" fontWeight="700" fill="currentColor">
          {date}
        </text>
        <text x="60" y="74" textAnchor="middle" fontSize="9" letterSpacing="2" fill="currentColor">
          BHEED
        </text>
      </svg>
    </span>
  );
}

function SectionHead({
  no,
  title,
  hint,
  aside,
}: {
  no: number;
  title: string;
  hint?: string;
  aside?: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className={styles.sectionHead}>
      <div>
        <span className={styles.sectionNo}>
          {t('explore.no')} {String(no).padStart(2, '0')}
        </span>
        <h2 className={styles.sectionTitle}>{title}</h2>
        {hint ? <p className={styles.sectionHint}>{hint}</p> : null}
      </div>
      {aside}
    </div>
  );
}

export function ExploreScreen({
  cityName,
  places,
  map,
  onOpen,
}: {
  cityName: string;
  places: PlacesResponse | null;
  map: MapResponse | null;
  onOpen: (id: string) => void;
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
  const gems = filtered.filter((p) => p.hidden);
  const listed = showAll ? filtered : filtered.slice(0, 12);
  const browsing = category !== 'all' || query.trim() !== '';
  const ticker = all.filter((p) => now.get(p.id)?.open).slice(0, 8);

  const locale = LOCALE[lang];
  const dateLine = today.toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const stampDate = today
    .toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
    .toUpperCase();
  const [before, after] = t('explore.title', { city: '\u0000' }).split('\u0000');

  if (!places) return <Loading label={t('state.loading')} lines={6} />;

  let section = 0;

  return (
    <section className={styles.screen} aria-labelledby="explore-title">
      <div className={styles.greeting}>
        <span className={styles.kicker}>
          {dayGlyph(today.getHours())} {t('explore.greeting')} <b>·</b> {dateLine}
        </span>
        <h1 id="explore-title" className={styles.screenTitle}>
          {before}
          <em>{cityName}</em>
          {after}
        </h1>
        <p className={styles.subtitle}>{t('explore.subtitle')}</p>
      </div>

      {ticker.length > 0 && !browsing ? (
        <div className={styles.ticker} aria-label={t('explore.ticker', { city: cityName })}>
          <span className={styles.tickerLabel}>📯 {t('explore.ticker', { city: cityName })}</span>
          <div className={styles.tickerTrack}>
            <span>
              {ticker.map((p) => {
                const n = now.get(p.id);
                return (
                  <button key={p.id} type="button" onClick={() => onOpen(p.id)}>
                    ✦ {name(p)} —{' '}
                    <i style={{ color: LEVEL_COLOR[n?.level ?? 'seats_likely'] }}>
                      {t(`street.${n?.level ?? 'seats_likely'}`)}
                    </i>
                  </button>
                );
              })}
            </span>
          </div>
        </div>
      ) : null}

      <div className={styles.searchBox}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M20 20 L16.5 16.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('explore.search')}
          aria-label={t('explore.search')}
        />
      </div>

      <div className={styles.chips} role="tablist" aria-label={t('explore.search')}>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={category === c.id}
            className={`${styles.chip} ${category === c.id ? styles.chipOn : ''}`}
            onClick={() => setCategory(c.id)}
          >
            <span aria-hidden="true">{c.icon}</span>
            {t(c.key)}
          </button>
        ))}
      </div>

      {featured && !browsing ? (
        <motion.button
          type="button"
          className={styles.hero}
          onClick={() => onOpen(featured.id)}
          whileTap={{ scale: 0.985 }}
        >
          <span className={styles.heroPhoto}>
            <PlacePhoto src={featured.photo?.large} alt="" kind={featured.kind} eager />
          </span>
          <span className={styles.postcardLabel}>{t('explore.postcard', { city: cityName })}</span>
          <Postmark city={cityName} date={stampDate} />
          <span className={styles.heroText}>
            <span className={styles.heroMeta}>
              <span className={styles.glass}>{t(`kind.${featured.kind}`)}</span>
              {now.get(featured.id)?.open ? (
                <span className={styles.glass}>
                  <i
                    className={styles.dot}
                    style={{
                      background: LEVEL_COLOR[now.get(featured.id)?.level ?? 'seats_likely'],
                    }}
                  />
                  {t(`street.${now.get(featured.id)?.level ?? 'seats_likely'}`)}
                </span>
              ) : null}
            </span>
            <h2>{name(featured)}</h2>
          </span>
        </motion.button>
      ) : null}

      {quiet.length > 0 && !browsing ? (
        <div>
          <SectionHead
            no={++section}
            title={`🕰️ ${t('explore.quietNow')}`}
            hint={t('explore.quietHint')}
          />
          <div className={`${styles.carousel} ${styles.carouselWide}`}>
            {quiet.map((p, i) => (
              <motion.button
                key={p.id}
                type="button"
                className={`${styles.placeCard} ${styles.polaroid}`}
                style={{ rotate: i % 2 ? '1.2deg' : '-1.2deg' }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onOpen(p.id)}
              >
                <span className={styles.cardPhoto}>
                  <PlacePhoto src={p.photo?.small} alt="" kind={p.kind} />
                </span>
                <span className={styles.polaroidCaption}>
                  <strong>{name(p)}</strong>
                  <span>
                    <i
                      className={styles.dot}
                      style={{ background: LEVEL_COLOR[now.get(p.id)?.level ?? 'seats_likely'] }}
                    />
                    {t(`street.${now.get(p.id)?.level ?? 'seats_likely'}`)} ·{' '}
                    {pct(now.get(p.id)?.occ ?? 0)}
                  </span>
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      ) : null}

      {mustSee.length > 0 && !browsing ? (
        <div>
          <SectionHead no={++section} title={`🏛️ ${t('explore.mustSee', { city: cityName })}`} />
          <div className={styles.carousel}>
            {mustSee.map((p) => (
              <motion.button
                key={p.id}
                type="button"
                className={styles.placeCard}
                whileTap={{ scale: 0.96 }}
                onClick={() => onOpen(p.id)}
              >
                <span className={styles.stamp}>
                  <span className={styles.cardPhoto}>
                    <PlacePhoto src={p.photo?.small} alt="" kind={p.kind} />
                  </span>
                  <span className={styles.stampValue} aria-hidden="true">
                    {KIND_ICON[p.kind]}
                  </span>
                </span>
                <span className={styles.cardName}>
                  {p.hidden ? '💎 ' : ''}
                  {name(p)}
                </span>
                <span className={styles.cardSub}>{t(`kind.${p.kind}`)}</span>
              </motion.button>
            ))}
          </div>
        </div>
      ) : null}

      {gems.length > 0 && !browsing ? (
        <div>
          <SectionHead
            no={++section}
            title={`🗝️ ${t('explore.gems')}`}
            hint={t('explore.gemsHint')}
          />
          <div className={`${styles.carousel} ${styles.carouselWide}`}>
            {gems.map((p) => (
              <motion.button
                key={p.id}
                type="button"
                className={styles.placeCard}
                whileTap={{ scale: 0.97 }}
                onClick={() => onOpen(p.id)}
              >
                <span className={`${styles.cardPhoto} ${styles.cardFramed}`}>
                  <PlacePhoto src={p.photo?.small} alt="" kind={p.kind} />
                  <span className={`${styles.cardBadge} ${styles.glass}`}>
                    💎 {t('place.hiddenGem')}
                  </span>
                  <span className={styles.cardOver}>
                    <strong>{name(p)}</strong>
                    <span>{t(`kind.${p.kind}`)}</span>
                  </span>
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      ) : null}

      <div>
        <SectionHead
          no={++section}
          title={`📜 ${t('explore.all')}`}
          aside={<span className={styles.hint}>{t('explore.count', { n: filtered.length })}</span>}
        />
        {filtered.length === 0 ? <p className={styles.hint}>{t('explore.none')}</p> : null}
        <ul className={styles.list}>
          {listed.map((p) => (
            <li key={p.id}>
              <button type="button" className={styles.listRow} onClick={() => onOpen(p.id)}>
                <span className={styles.rowThumb}>
                  <PlacePhoto src={p.photo?.small} alt="" kind={p.kind} />
                </span>
                <span className={styles.rowText}>
                  <strong>{name(p)}</strong>
                  <span>
                    {p.hidden ? '💎 ' : ''}
                    {t(`kind.${p.kind}`)}
                  </span>
                </span>
                <LevelDot now={now.get(p.id)} />
              </button>
            </li>
          ))}
        </ul>
        {!showAll && filtered.length > listed.length ? (
          <button type="button" className={`btn ${styles.more}`} onClick={() => setShowAll(true)}>
            {t('explore.count', { n: filtered.length - listed.length })} +
          </button>
        ) : null}
      </div>
      <p className={styles.fleuron} aria-hidden="true">
        ❦
      </p>
    </section>
  );
}

'use client';

import { motion } from 'framer-motion';
import { LocateFixed, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CitiesResponse } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { LiveLocation } from '@/lib/useLiveLocation';
import styles from './app.module.css';
import { spring } from './motion';

type City = CitiesResponse['cities'][number];

/** Bottom sheet with the offered cities by state, a search, and "use my location" for the nearest. */
export function CityPicker({
  cities,
  value,
  nearestId,
  location,
  onPick,
  onClose,
}: {
  cities: City[];
  value: string;
  /** The person's nearest city, once their position is known. */
  nearestId: string | null;
  location: LiveLocation;
  onPick: (cityId: string) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const { status, point, ask } = location;
  // The city is picked when the position arrives, and only if it was asked for here.
  const asked = useRef(false);
  const useMine = () => {
    asked.current = true;
    if (point && nearestId) onPick(nearestId);
    else if (!point) ask();
  };
  useEffect(() => {
    if (asked.current && point && nearestId) onPick(nearestId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [point, nearestId]);
  const message =
    status === 'denied'
      ? t('near.denied')
      : status === 'failed'
        ? t('near.failed')
        : point && !nearestId
          ? t('city.noneNear')
          : null;

  // Live cities (Vadodara, Ahmedabad, Mumbai) first; the order is otherwise the API's.
  const q = query.trim().toLowerCase();
  const matches = cities
    .filter((c) => c.name.toLowerCase().includes(q))
    .sort((a, b) => Number(b.status === 'live') - Number(a.status === 'live'));
  // The state of the city on screen comes first.
  const here = cities.find((c) => c.id === value)?.state;
  const states = ['Gujarat', 'Maharashtra'].sort((a, b) => Number(b === here) - Number(a === here));

  return (
    <>
      <motion.div
        className={styles.backdrop}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.div
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="city-title"
        initial={{ y: '100%', x: '-50%' }}
        animate={{ y: 0, x: '-50%' }}
        exit={{ y: '100%', x: '-50%' }}
        transition={spring}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 120) onClose();
        }}
      >
        <div className={styles.grabber} />
        <div className={styles.sectionHead}>
          <h2 id="city-title" className={styles.sectionTitle}>
            {t('city.pick')}
          </h2>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={useMine}
            disabled={status === 'asking'}
          >
            <LocateFixed size={17} strokeWidth={2} aria-hidden="true" />
            {status === 'asking' ? t('search.locating') : t('search.cityDetect')}
          </button>
        </div>
        {message ? (
          <p className={styles.warn} role="status">
            {message}
          </p>
        ) : null}
        <div className={styles.searchBox}>
          <Search size={19} strokeWidth={1.9} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('city.search')}
            aria-label={t('city.search')}
          />
        </div>
        {matches.length === 0 ? <p className={styles.hint}>{t('city.none')}</p> : null}
        {states.map((state) => {
          const list = matches.filter((c) => c.state === state);
          return list.length === 0 ? null : (
            <section key={state}>
              <h3 className={styles.nearHead}>
                {state === 'Gujarat' ? t('city.gujarat') : t('city.maharashtra')}
              </h3>
              <div className={styles.cityGrid}>
                {list.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`${styles.cityOption} ${c.id === value ? styles.cityOptionOn : ''}`}
                    onClick={() => onPick(c.id)}
                    aria-pressed={c.id === value}
                  >
                    <strong>{c.name}</strong>
                    {c.status === 'live' ? (
                      <span className={styles.cityLive}>
                        <i aria-hidden="true" />
                        {t('city.live')}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </motion.div>
    </>
  );
}

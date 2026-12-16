'use client';

import { haversineKm } from '@bheed/core';
import { motion } from 'framer-motion';
import { LocateFixed } from 'lucide-react';
import { useState } from 'react';
import type { CitiesResponse } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import styles from './app.module.css';
import { spring } from './motion';

type City = CitiesResponse['cities'][number];

/** Bottom sheet with the offered cities, live ones first, and "use my location" to pick the nearest. */
export function CityPicker({
  cities,
  value,
  onPick,
  onClose,
}: {
  cities: City[];
  value: string;
  onPick: (cityId: string) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [message, setMessage] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  function nearest() {
    setMessage(null);
    if (!('geolocation' in navigator)) {
      setMessage(t('search.locationDenied'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const point = { lat: coords.latitude, lng: coords.longitude };
        const best = cities
          .map((c) => ({ c, km: haversineKm(point, c) }))
          .sort((a, b) => a.km - b.km)[0];
        if (best && best.km < 120) onPick(best.c.id);
        else setMessage(t('city.noneNear'));
      },
      () => {
        setLocating(false);
        setMessage(t('search.locationDenied'));
      },
      { timeout: 10_000, maximumAge: 300_000 },
    );
  }

  // Live cities (Vadodara, Ahmedabad, Mumbai) first; the order is otherwise the API's.
  const ordered = [...cities].sort(
    (a, b) => Number(b.status === 'live') - Number(a.status === 'live'),
  );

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
          <button type="button" className="btn btn-quiet" onClick={nearest} disabled={locating}>
            <LocateFixed size={17} strokeWidth={2} aria-hidden="true" />
            {locating ? t('search.locating') : t('search.cityDetect')}
          </button>
        </div>
        {message ? (
          <p className={styles.warn} role="status">
            {message}
          </p>
        ) : null}
        <div className={styles.cityGrid}>
          {ordered.map((c) => (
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
              ) : (
                <span>{c.state === 'Gujarat' ? t('city.gujarat') : t('city.maharashtra')}</span>
              )}
            </button>
          ))}
        </div>
      </motion.div>
    </>
  );
}

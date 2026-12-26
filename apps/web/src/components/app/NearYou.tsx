'use client';

import type { LatLng } from '@bheed/core';
import { motion } from 'framer-motion';
import { ArrowRight, ChevronRight, Compass, LocateFixed, Route } from 'lucide-react';
import { useMemo } from 'react';
import type { MapResponse } from '@/lib/api';
import { pct } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { distanceLabel, nearby, type NearPlace } from '@/lib/near';
import type { LiveLocation } from '@/lib/useLiveLocation';
import styles from './app.module.css';
import { Crowd } from './Crowd';
import { KindIcon } from './icons';
import { reveal, revealAt } from './motion';
import { PlacePhoto } from './PlacePhoto';
import { SectionHead } from './SectionHead';

const ROWS = 4;
const LESSER = 10;

/** Asks for the position, saying first what it is for. */
export function LocationPrompt({ location }: { location: LiveLocation }) {
  const { t } = useI18n();
  const { status, ask } = location;
  return (
    <motion.div className={styles.nearPrompt} {...reveal}>
      <span className={styles.nearIcon} aria-hidden="true">
        <LocateFixed size={20} strokeWidth={2} />
      </span>
      <div>
        <strong>{t('near.prompt')}</strong>
        <p role="status">
          {status === 'denied'
            ? t('near.denied')
            : status === 'failed'
              ? t('near.failed')
              : t('near.promptBody')}
        </p>
      </div>
      <button
        type="button"
        className="btn btn-primary"
        onClick={ask}
        disabled={status === 'asking'}
      >
        {status === 'asking' ? t('search.locating') : t('near.turnOn')}
      </button>
    </motion.div>
  );
}

/** Around the person right now: one suggestion, quiet places, crowds to avoid, lesser-known spots. */
export function NearYou({
  maps,
  point,
  onOpen,
  onReels,
}: {
  maps: MapResponse[];
  point: LatLng;
  onOpen: (id: string) => void;
  onReels: () => void;
}) {
  const { t } = useI18n();
  const near = useMemo(() => nearby(maps, point), [maps, point]);
  const best = near.quiet[0];
  const crowded = near.busy.find((p) => p.kind !== 'station');

  const row = (p: NearPlace, i: number) => (
    <motion.li key={p.id} {...revealAt(i)}>
      <button type="button" className={styles.listRow} onClick={() => onOpen(p.id)}>
        <span className={styles.rowThumb}>
          <PlacePhoto src={p.photo?.small} alt="" kind={p.kind} />
        </span>
        <span className={styles.rowText}>
          <strong>{p.name}</strong>
          <span>
            {p.hidden ? <Compass size={12} strokeWidth={2} aria-hidden="true" /> : null}
            {distanceLabel(p.km)} · {t(`kind.${p.kind}`)}
          </span>
        </span>
        <Crowd now={p} />
        <ChevronRight size={18} className={styles.chev} aria-hidden="true" />
      </button>
    </motion.li>
  );

  return (
    <div className={styles.near}>
      <SectionHead title={t('near.title')} hint={t('near.within', { km: near.radiusKm })} />

      {best ? (
        <motion.button
          type="button"
          className={styles.nearBest}
          onClick={() => onOpen(best.id)}
          whileTap={{ scale: 0.985 }}
          {...reveal}
        >
          <span className={styles.nearBestPhoto}>
            <PlacePhoto src={best.photo?.small} alt="" kind={best.kind} />
          </span>
          <span className={styles.nearBestText}>
            <span>{t('near.suggestTitle')}</span>
            <strong>{best.name}</strong>
            <span>
              {crowded
                ? t('near.suggestInstead', {
                    busy: crowded.name,
                    pct: pct(crowded.occ),
                    km: distanceLabel(best.km),
                  })
                : t('near.suggest', { km: distanceLabel(best.km) })}
            </span>
          </span>
          <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
        </motion.button>
      ) : (
        <p className={styles.hint}>{t('near.none')}</p>
      )}

      {near.quiet.length > 1 ? (
        <div>
          <h3 className={styles.nearHead}>{t('near.quiet')}</h3>
          <ul className={styles.list}>{near.quiet.slice(1, 1 + ROWS).map(row)}</ul>
        </div>
      ) : null}

      {near.busy.length + near.roads.length > 0 ? (
        <div>
          <h3 className={styles.nearHead}>{t('near.busy')}</h3>
          <ul className={styles.list}>
            {near.busy.slice(0, ROWS).map(row)}
            {near.roads.slice(0, ROWS / 2).map((road) => (
              <li key={road.id}>
                <div className={`${styles.listRow} ${styles.nearRoad}`}>
                  <span className={styles.rowThumb} aria-hidden="true">
                    <span className={styles.photoEmpty}>
                      <Route size={20} strokeWidth={1.8} />
                    </span>
                  </span>
                  <span className={styles.rowText}>
                    <strong>{road.name}</strong>
                    <span>
                      {distanceLabel(road.km)} ·{' '}
                      {road.live?.closed
                        ? t('map.roadClosed')
                        : road.live
                          ? t('map.kmh', { n: Math.round(road.live.speedKmh) })
                          : t('near.usual')}
                    </span>
                  </span>
                  <span className={styles.nearTraffic}>{t(`traffic.${road.level}`)}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {near.lesser.length > 0 ? (
        <div>
          <div className={styles.nearRowHead}>
            <h3 className={styles.nearHead}>{t('near.lesser')}</h3>
            <button type="button" className={styles.linkBtn} onClick={onReels}>
              {t('near.reels')}
              <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <div className={styles.carousel}>
            {near.lesser.slice(0, LESSER).map((p, i) => (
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
                    <Crowd now={p} onPhoto />
                  </span>
                </span>
                <span className={styles.cardName}>{p.name}</span>
                <span className={styles.cardSub}>
                  <KindIcon kind={p.kind} size={12} /> {distanceLabel(p.km)}
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

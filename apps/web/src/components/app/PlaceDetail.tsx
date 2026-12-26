'use client';

/* eslint-disable @next/next/no-img-element -- remote Wikimedia photos in a static export */
import { slotDate, slotIndex, slotKeyAt } from '@bheed/core';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Clock,
  Compass,
  Heart,
  MapPin,
  Navigation,
  Share2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ErrorState, Loading } from '@/components/ui/States';
import { api, type Photo } from '@/lib/api';
import { clockLabel, LEVEL_COLOR, pct, timeLabel } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { directionsUrl, instagramTagUrl, sharePlace, useSaved } from '@/lib/places';
import { useAsync } from '@/lib/useAsync';
import styles from './app.module.css';
import { DayTimeline } from './DayTimeline';
import { KindIcon } from './icons';
import { reveal, spring } from './motion';

/** "Quietest today" only looks at hours people go out: 6 AM to 11 PM. */
const DAY_FROM = 12;
const DAY_TO = 46;

/** Full-resolution viewer: the 3840 px rendition (or the original when smaller). */
function Lightbox({ photo, onClose }: { photo: Photo; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <motion.div
      className={styles.lightbox}
      role="dialog"
      aria-modal="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      // Tap the photo or the dark area to close; the credit bar stays readable.
      onClick={(e) => {
        const target = e.target as HTMLElement;
        if (target === e.currentTarget || target.tagName === 'IMG') onClose();
      }}
    >
      <motion.img
        src={photo.full}
        alt={photo.title}
        referrerPolicy="no-referrer"
        initial={{ scale: 0.94 }}
        animate={{ scale: 1 }}
        transition={spring}
      />
      <div className={styles.lightboxBar}>
        <span>{t('place.photoCredit', { author: photo.author, license: photo.license })}</span>
        <button
          type="button"
          className={styles.roundBtn}
          onClick={onClose}
          aria-label={t('place.close')}
        >
          <X size={18} strokeWidth={2.2} />
        </button>
      </div>
    </motion.div>
  );
}

export function PlaceDetail({
  id,
  onClose,
  onPlan,
}: {
  id: string;
  onClose: () => void;
  onPlan: (id: string, cityId: string | null) => void;
}) {
  const { t, lang } = useI18n();
  const { state, retry } = useAsync(() => api.place(id), [id]);
  const today = slotDate(slotKeyAt(new Date()));
  const forecast = useAsync(
    () =>
      state.status === 'success' && state.data.forecast
        ? api.forecast(id, today)
        : Promise.resolve(null),
    [id, today, state.status],
  );
  const { isSaved, toggle } = useSaved();
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState<Photo | null>(null);
  const [more, setMore] = useState(false);
  const track = useRef<HTMLDivElement>(null);

  // Escape closes the viewer, then the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (zoom) setZoom(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom, onClose]);

  const place = state.status === 'success' ? state.data : null;
  const photos = place?.photos ?? [];
  const tag = place?.tags[0];

  const now = slotKeyAt(new Date());
  const slots =
    forecast.state.status === 'success' && forecast.state.data ? forecast.state.data.slots : [];
  const current = slots.find((s) => s.slot === now);
  const quietest = slots
    .filter((s) => {
      const i = slotIndex(s.slot);
      return s.slot >= now && s.occ > 0.02 && i >= DAY_FROM && i < DAY_TO;
    })
    .sort((a, b) => a.occ - b.occ)[0];

  return (
    <motion.div
      className={styles.detail}
      role="dialog"
      aria-modal="true"
      aria-label={place?.name ?? ''}
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={spring}
    >
      <div className={styles.detailInner}>
        <div className={styles.gallery}>
          {photos.length > 0 ? (
            <div
              ref={track}
              className={styles.galleryTrack}
              onScroll={(e) => {
                const el = e.currentTarget;
                setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
              }}
            >
              {photos.map((p, i) => (
                <button
                  key={p.title}
                  type="button"
                  onClick={() => setZoom(p)}
                  aria-label={t('place.viewFull')}
                >
                  <img
                    src={p.large}
                    alt={i === 0 ? (place?.name ?? '') : ''}
                    loading={i < 2 ? 'eager' : 'lazy'}
                    decoding="async"
                    referrerPolicy="no-referrer"
                  />
                </button>
              ))}
            </div>
          ) : (
            <div className={styles.photoEmpty} aria-hidden="true">
              {place ? <KindIcon kind={place.kind} size={44} /> : null}
            </div>
          )}
          <div className={styles.galleryShade} />
          <div className={styles.galleryTop}>
            <button
              type="button"
              className={styles.roundBtn}
              onClick={onClose}
              aria-label={t('place.close')}
            >
              <ArrowLeft size={20} strokeWidth={2} />
            </button>
            {place ? (
              <span style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className={styles.roundBtn}
                  aria-label={t('place.share')}
                  onClick={() =>
                    void sharePlace(
                      place.name,
                      place.description ?? '',
                      place.wikipedia ?? directionsUrl(place.lat, place.lng),
                    )
                  }
                >
                  <Share2 size={18} strokeWidth={2} />
                </button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.85 }}
                  className={`${styles.roundBtn} ${isSaved(place.id) ? styles.roundBtnOn : ''}`}
                  aria-pressed={isSaved(place.id)}
                  aria-label={isSaved(place.id) ? t('place.saved') : t('place.save')}
                  onClick={() => toggle(place.id)}
                >
                  <Heart
                    size={19}
                    strokeWidth={2}
                    fill={isSaved(place.id) ? 'currentColor' : 'none'}
                  />
                </motion.button>
              </span>
            ) : null}
          </div>
          {photos.length > 1 ? (
            <div className={styles.galleryDots} aria-hidden="true">
              {photos.map((p, i) => (
                <span key={p.title} className={i === index ? styles.galleryDotOn : undefined} />
              ))}
            </div>
          ) : null}
          {photos[index] ? (
            <span className={styles.credit}>
              {t('place.photoCredit', {
                author: photos[index].author,
                license: photos[index].license,
              })}
            </span>
          ) : null}
        </div>

        <div className={styles.detailBody}>
          {state.status === 'error' ? (
            <ErrorState
              message={state.error.message}
              retryLabel={t('state.retry')}
              onRetry={retry}
            />
          ) : !place ? (
            <Loading label={t('state.loading')} lines={5} />
          ) : (
            <>
              <motion.div className={styles.detailTitle} {...reveal}>
                <div className={styles.tagRow}>
                  <span className={styles.tag}>
                    <KindIcon kind={place.kind} size={14} /> {t(`kind.${place.kind}`)}
                  </span>
                  {place.hidden ? (
                    <span className={`${styles.tag} ${styles.tagGem}`}>
                      <Compass size={13} strokeWidth={2} aria-hidden="true" />{' '}
                      {t('explore.cat.lesser')}
                    </span>
                  ) : null}
                  {place.cityName ? (
                    <span className={styles.tag}>
                      <MapPin size={13} strokeWidth={2} aria-hidden="true" /> {place.cityName}
                    </span>
                  ) : null}
                </div>
                <h1>{lang === 'gu' && place.nameGu ? place.nameGu : place.name}</h1>
                {place.nameGu && lang !== 'gu' ? (
                  <p className="gu" lang="gu">
                    {place.nameGu}
                  </p>
                ) : null}
                {place.description ? <p className={styles.hint}>{place.description}</p> : null}
              </motion.div>

              {place.forecast ? (
                <motion.div className={styles.statGrid} {...reveal}>
                  <div className={styles.stat}>
                    <span className={styles.eyebrow}>{t('place.now')}</span>
                    {current && current.occ > 0.02 ? (
                      <strong>
                        <i
                          className={styles.dot}
                          style={{ background: LEVEL_COLOR[current.level] }}
                        />
                        {t(`street.${current.level}`)}
                      </strong>
                    ) : (
                      <strong>{slots.length ? t('place.closedNow') : '…'}</strong>
                    )}
                    {current && current.occ > 0.02 ? (
                      <span className={styles.hint}>{pct(current.occ)}</span>
                    ) : null}
                  </div>
                  <div className={styles.stat}>
                    <span className={styles.eyebrow}>{t('place.bestTime')}</span>
                    <strong>
                      {quietest ? timeLabel(quietest.slot) : slots.length ? '–' : '…'}
                    </strong>
                    {quietest ? <span className={styles.hint}>{pct(quietest.occ)}</span> : null}
                  </div>
                </motion.div>
              ) : (
                <p className={styles.hint}>{t('place.noForecast')}</p>
              )}

              {place.open ? (
                <p className={styles.hours}>
                  <Clock size={16} strokeWidth={1.9} aria-hidden="true" />
                  {t('place.hours', {
                    from: clockLabel(place.open.from * 30),
                    to: clockLabel(place.open.to * 30),
                  })}
                </p>
              ) : null}

              <motion.div className={styles.actionRow} {...reveal}>
                {place.forecast ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onPlan(place.id, place.cityId)}
                  >
                    {t('place.plan')}
                  </button>
                ) : (
                  <a
                    className="btn btn-primary"
                    href={directionsUrl(place.lat, place.lng)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t('place.directions')}
                  </a>
                )}
                {place.forecast ? (
                  <a
                    className="btn"
                    href={directionsUrl(place.lat, place.lng)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t('place.directions')}
                  >
                    <Navigation size={19} strokeWidth={1.9} />
                  </a>
                ) : null}
                {tag ? (
                  <a
                    className="btn"
                    href={instagramTagUrl(tag)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t('place.instagram', { tag })}
                  >
                    <Camera size={19} strokeWidth={1.9} />
                  </a>
                ) : null}
              </motion.div>

              {place.summary ? (
                <motion.div className={styles.about} {...reveal}>
                  <h2 className={styles.sectionTitle}>{t('place.about')}</h2>
                  <p className={more ? undefined : styles.clamp}>{place.summary}</p>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    {!more && place.summary.length > 260 ? (
                      <button
                        type="button"
                        className={styles.linkBtn}
                        onClick={() => setMore(true)}
                      >
                        {t('place.readMore')}
                      </button>
                    ) : null}
                    {place.wikipedia ? (
                      <a
                        className={styles.linkBtn}
                        href={place.wikipedia}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t('place.wikipedia')}
                        <ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                </motion.div>
              ) : null}

              {place.forecast ? (
                <motion.div {...reveal}>
                  <DayTimeline id={place.id} name={place.name} date={today} />
                </motion.div>
              ) : null}

              {tag ? (
                <motion.a
                  className={styles.linkBtn}
                  href={instagramTagUrl(tag)}
                  target="_blank"
                  rel="noreferrer"
                  {...reveal}
                >
                  <Camera size={16} strokeWidth={1.9} aria-hidden="true" />
                  {t('place.instagram', { tag })}
                  <ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" />
                </motion.a>
              ) : null}

              {photos.length > 0 ? (
                <div className={styles.credits}>
                  <strong>{t('place.credits')}</strong>
                  {photos.map((p) => (
                    <span key={p.title}>
                      <a href={p.page} target="_blank" rel="noreferrer">
                        {p.title}
                      </a>{' '}
                      · {p.author} ·{' '}
                      {p.licenseUrl ? (
                        <a href={p.licenseUrl} target="_blank" rel="noreferrer">
                          {p.license}
                        </a>
                      ) : (
                        p.license
                      )}
                    </span>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
      <AnimatePresence>
        {zoom ? <Lightbox photo={zoom} onClose={() => setZoom(null)} /> : null}
      </AnimatePresence>
    </motion.div>
  );
}

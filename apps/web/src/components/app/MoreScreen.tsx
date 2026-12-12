'use client';

import { motion } from 'framer-motion';
import type { PlacesResponse } from '@/lib/api';
import { LANGS, useI18n } from '@/lib/i18n';
import { APK_URL } from '@/lib/links';
import { useSaved } from '@/lib/places';
import styles from './app.module.css';
import { reveal } from './motion';
import { PlacePhoto } from './PlacePhoto';

const IS_MOBILE = process.env.NEXT_PUBLIC_BHEED_TARGET === 'mobile';
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');

export function MoreScreen({
  places,
  onOpen,
  onReport,
  onShowIntro,
}: {
  places: PlacesResponse | null;
  onOpen: (id: string) => void;
  onReport: () => void;
  onShowIntro: () => void;
}) {
  const { t, lang, setLang } = useI18n();
  const { saved } = useSaved();
  const savedHere = (places?.places ?? []).filter((p) => saved.includes(p.id));
  const storyUrl = IS_MOBILE ? (SITE_URL ? `${SITE_URL}/` : null) : '/';

  return (
    <section className={styles.screen} aria-labelledby="more-title">
      <h1 id="more-title" className={styles.screenTitle}>
        {t('more.title')}
      </h1>

      <motion.ul className={styles.menu} {...reveal}>
        <li>
          <button type="button" className={styles.menuItem} onClick={onReport}>
            <i aria-hidden="true">📯</i>
            <span>
              <strong>{t('more.report')}</strong>
              <span>{t('more.reportHint')}</span>
            </span>
            <span className={styles.chev}>›</span>
          </button>
        </li>
        <li>
          <button type="button" className={styles.menuItem} onClick={onShowIntro}>
            <i aria-hidden="true">📜</i>
            <span>
              <strong>{t('settings.howItWorks')}</strong>
            </span>
            <span className={styles.chev}>›</span>
          </button>
        </li>
        {storyUrl ? (
          <li>
            <a
              className={styles.menuItem}
              href={storyUrl}
              target={IS_MOBILE ? '_blank' : undefined}
              rel="noreferrer"
            >
              <i aria-hidden="true">📖</i>
              <span>
                <strong>{t('more.story')}</strong>
              </span>
              <span className={styles.chev}>›</span>
            </a>
          </li>
        ) : null}
      </motion.ul>

      <motion.div {...reveal}>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>♥ {t('more.saved')}</h2>
        </div>
        {savedHere.length === 0 ? (
          <p className={styles.hint}>{t('more.savedNone')}</p>
        ) : (
          <ul className={styles.list}>
            {savedHere.map((p) => (
              <li key={p.id}>
                <button type="button" className={styles.listRow} onClick={() => onOpen(p.id)}>
                  <span className={styles.rowThumb}>
                    <PlacePhoto src={p.photo?.small} alt="" kind={p.kind} />
                  </span>
                  <span className={styles.rowText}>
                    <strong>{lang === 'gu' && p.nameGu ? p.nameGu : p.name}</strong>
                    <span>{t(`kind.${p.kind}`)}</span>
                  </span>
                  <span className={styles.chev}>›</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </motion.div>

      <motion.fieldset className={styles.field} {...reveal}>
        <legend>{t('settings.language')}</legend>
        <div className={styles.segmented}>
          {LANGS.map((l) => (
            <label key={l.id} className={lang === l.id ? styles.segOn : undefined} lang={l.id}>
              <input
                type="radio"
                name="lang"
                value={l.id}
                checked={lang === l.id}
                onChange={() => setLang(l.id)}
              />
              <span className={l.script === 'deva' ? 'deva' : l.script === 'gu' ? 'gu' : undefined}>
                {l.label}
              </span>
            </label>
          ))}
        </div>
      </motion.fieldset>

      <motion.div className={styles.privacy} {...reveal}>
        <h2 className={styles.sectionTitle}>🗝️ {t('settings.privacyTitle')}</h2>
        <p className={styles.hint}>{t('settings.privacyBody')}</p>
      </motion.div>

      {IS_MOBILE ? null : (
        <motion.div className={styles.privacy} {...reveal}>
          <a href={APK_URL} className="btn btn-primary" download>
            {t('settings.getApk')}
          </a>
          <p className={styles.hint}>{t('settings.getApkHint')}</p>
          <p className={styles.hint}>{t('settings.install')}</p>
        </motion.div>
      )}
      <p className={styles.hint} style={{ textAlign: 'center' }}>
        Photos: Wikimedia Commons contributors · Text: Wikipedia (CC BY-SA) · Map © OpenStreetMap
      </p>
    </section>
  );
}

'use client';

import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  CircleQuestionMark,
  Download,
  Heart,
  Megaphone,
  ShieldCheck,
} from 'lucide-react';
import type { PlacesResponse } from '@/lib/api';
import { LANGS, useI18n } from '@/lib/i18n';
import { APK_URL } from '@/lib/links';
import { useSaved } from '@/lib/places';
import styles from './app.module.css';
import { reveal, revealAt, spring } from './motion';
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
      <motion.h1
        id="more-title"
        className={styles.screenTitle}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        {t('more.title')}
      </motion.h1>

      {/* The one thing worth doing here: tell the next person how busy it is. */}
      <motion.button
        type="button"
        className={styles.reportCard}
        onClick={onReport}
        whileTap={{ scale: 0.98 }}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
      >
        <span className={styles.reportIcon} aria-hidden="true">
          <Megaphone size={22} strokeWidth={1.9} />
        </span>
        <span className={styles.reportText}>
          <strong>{t('more.report')}</strong>
          <span>{t('more.reportHint')}</span>
        </span>
        <span className={styles.reportGo} aria-hidden="true">
          <ArrowUpRight size={20} strokeWidth={2} />
        </span>
      </motion.button>

      <motion.div {...reveal}>
        <div className={styles.groupHead}>
          <h2>{t('more.saved')}</h2>
          {savedHere.length > 0 ? <span className={styles.count}>{savedHere.length}</span> : null}
        </div>
        {savedHere.length === 0 ? (
          <div className={styles.emptyCard}>
            <span aria-hidden="true">
              <Heart size={20} strokeWidth={1.9} />
            </span>
            <p>{t('more.savedNone')}</p>
          </div>
        ) : (
          <ul className={styles.group}>
            {savedHere.map((p, i) => (
              <motion.li key={p.id} {...revealAt(i)}>
                <button type="button" className={styles.groupRow} onClick={() => onOpen(p.id)}>
                  <span className={styles.groupThumb}>
                    <PlacePhoto src={p.photo?.small} alt="" kind={p.kind} />
                  </span>
                  <span className={styles.groupText}>
                    <strong>{lang === 'gu' && p.nameGu ? p.nameGu : p.name}</strong>
                    <span>{t(`kind.${p.kind}`)}</span>
                  </span>
                  <ChevronRight size={18} className={styles.chev} aria-hidden="true" />
                </button>
              </motion.li>
            ))}
          </ul>
        )}
      </motion.div>

      <motion.div {...reveal}>
        <div className={styles.groupHead}>
          <h2>{t('more.about')}</h2>
        </div>
        <ul className={styles.group}>
          <li>
            <button type="button" className={styles.groupRow} onClick={onShowIntro}>
              <span className={styles.groupIcon} aria-hidden="true">
                <CircleQuestionMark size={19} strokeWidth={1.9} />
              </span>
              <span className={styles.groupText}>
                <strong>{t('settings.howItWorks')}</strong>
              </span>
              <ChevronRight size={18} className={styles.chev} aria-hidden="true" />
            </button>
          </li>
          {storyUrl ? (
            <li>
              <a
                className={styles.groupRow}
                href={storyUrl}
                target={IS_MOBILE ? '_blank' : undefined}
                rel="noreferrer"
              >
                <span className={styles.groupIcon} aria-hidden="true">
                  <BookOpen size={19} strokeWidth={1.9} />
                </span>
                <span className={styles.groupText}>
                  <strong>{t('more.story')}</strong>
                </span>
                <ChevronRight size={18} className={styles.chev} aria-hidden="true" />
              </a>
            </li>
          ) : null}
          {IS_MOBILE ? null : (
            <li>
              <a className={styles.groupRow} href={APK_URL} download>
                <span className={styles.groupIcon} aria-hidden="true">
                  <Download size={19} strokeWidth={1.9} />
                </span>
                <span className={styles.groupText}>
                  <strong>{t('settings.getApk')}</strong>
                  <span>{t('settings.getApkHint')}</span>
                </span>
                <ChevronRight size={18} className={styles.chev} aria-hidden="true" />
              </a>
            </li>
          )}
        </ul>
      </motion.div>

      <motion.fieldset className={styles.field} {...reveal}>
        <legend className={styles.groupLegend}>{t('settings.language')}</legend>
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
              {lang === l.id ? (
                <motion.span layoutId="lang-on" className={styles.segPill} transition={spring} />
              ) : null}
              <span className={l.script === 'deva' ? 'deva' : l.script === 'gu' ? 'gu' : undefined}>
                {l.label}
              </span>
            </label>
          ))}
        </div>
      </motion.fieldset>

      <motion.div className={styles.privacy} {...reveal}>
        <span className={styles.groupIcon} aria-hidden="true">
          <ShieldCheck size={19} strokeWidth={1.9} />
        </span>
        <div>
          <h2>{t('settings.privacyTitle')}</h2>
          <p>{t('settings.privacyBody')}</p>
        </div>
      </motion.div>

      {IS_MOBILE ? null : <p className={styles.footNote}>{t('settings.install')}</p>}
      <p className={styles.footNote}>
        Photos: Wikimedia Commons contributors · Text: Wikipedia (CC BY-SA) · Map © OpenStreetMap
      </p>
    </section>
  );
}

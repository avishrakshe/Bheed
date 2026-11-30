'use client';

import { LANGS, useI18n } from '@/lib/i18n';
import { APK_URL } from '@/lib/links';
import styles from './app.module.css';

const IS_MOBILE = process.env.NEXT_PUBLIC_BHEED_TARGET === 'mobile';

export function SettingsPanel({ onShowIntro }: { onShowIntro: () => void }) {
  const { t, lang, setLang } = useI18n();
  return (
    <section className={styles.settings} aria-labelledby="settings-title">
      <h1 id="settings-title" className={styles.screenTitle}>
        {t('settings.title')}
      </h1>
      <fieldset className={styles.field}>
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
              <span className={l.id === 'en' ? undefined : 'deva'}>{l.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="button" className="btn" onClick={onShowIntro}>
        {t('settings.howItWorks')}
      </button>
      <div className={styles.privacy}>
        <h2 className={styles.sectionTitle}>{t('settings.privacyTitle')}</h2>
        <p>{t('settings.privacyBody')}</p>
      </div>
      {/* Inside the Android app there is nothing to download or install. */}
      {IS_MOBILE ? null : (
        <>
          <a href={APK_URL} className="btn btn-red" download>
            {t('settings.getApk')}
          </a>
          <p className={styles.hint}>{t('settings.getApkHint')}</p>
          <p className={styles.hint}>{t('settings.install')}</p>
        </>
      )}
    </section>
  );
}

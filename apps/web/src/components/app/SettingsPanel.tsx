'use client';

import { LANGS, useI18n } from '@/lib/i18n';
import styles from './app.module.css';

export function SettingsPanel() {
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
      <div className={styles.privacy}>
        <h2 className={styles.sectionTitle}>{t('settings.privacyTitle')}</h2>
        <p>{t('settings.privacyBody')}</p>
      </div>
      <p className={styles.hint}>{t('settings.install')}</p>
    </section>
  );
}

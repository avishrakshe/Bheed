'use client';

import { motion } from 'framer-motion';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { APK_URL } from '@/lib/links';
import styles from './app.module.css';
import { reveal } from './motion';

/** Offers a newer Android version. The phone's browser downloads it, and Android installs it. */
export function UpdateCard({ version, onLater }: { version: string; onLater: () => void }) {
  const { t } = useI18n();
  const [started, setStarted] = useState(false);
  return (
    <motion.section className={styles.nearPrompt} aria-labelledby="update-title" {...reveal}>
      <span className={styles.nearIcon} aria-hidden="true">
        <Download size={20} strokeWidth={2} />
      </span>
      <div>
        <strong id="update-title">{t('update.title', { version })}</strong>
        <p role="status">{started ? t('update.started') : t('update.body')}</p>
      </div>
      <div className={styles.updateButtons}>
        <a
          className="btn btn-primary"
          href={APK_URL}
          target="_blank"
          rel="noreferrer"
          onClick={() => setStarted(true)}
        >
          {t('update.get')}
        </a>
        <button type="button" className="btn btn-quiet" onClick={onLater}>
          {t('update.later')}
        </button>
      </div>
    </motion.section>
  );
}

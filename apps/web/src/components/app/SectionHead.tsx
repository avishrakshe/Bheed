'use client';

import { motion } from 'framer-motion';
import styles from './app.module.css';
import { reveal } from './motion';

/** A section's title, an optional line under it and something on the right. */
export function SectionHead({
  title,
  hint,
  aside,
}: {
  title: string;
  hint?: string;
  aside?: React.ReactNode;
}) {
  return (
    <motion.div className={styles.sectionHead} {...reveal}>
      <div>
        <h2 className={styles.sectionTitle}>{title}</h2>
        {hint ? <p className={styles.sectionHint}>{hint}</p> : null}
      </div>
      {aside}
    </motion.div>
  );
}

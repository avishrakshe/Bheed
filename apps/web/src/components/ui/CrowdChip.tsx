import type { CrowdLevel } from '@bheed/core';
import { LEVEL_COLOR, LEVEL_INK } from '@/lib/format';
import styles from './ui.module.css';

/** Crowd level pill in the crowd colour scale (green → taxi yellow → dusk → deep red). */
export function CrowdChip({
  level,
  label,
  detail,
}: {
  level: CrowdLevel;
  label: string;
  detail?: string;
}) {
  return (
    <span
      className={styles.chip}
      style={{ background: LEVEL_COLOR[level], color: LEVEL_INK[level] }}
    >
      {label}
      {detail ? <span className={styles.chipDetail}>{detail}</span> : null}
    </span>
  );
}

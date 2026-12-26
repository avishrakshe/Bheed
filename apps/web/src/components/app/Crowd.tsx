'use client';

import { crowdLevel, inWindow, slotIndex, type CrowdLevel } from '@bheed/core';
import type { MapResponse } from '@/lib/api';
import { LEVEL_COLOR } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import styles from './app.module.css';

export interface CrowdNow {
  occ: number;
  level: CrowdLevel;
  open: boolean;
}

/** Crowd right now per place, from the map forecast (first slot). */
export function nowByPlace(map: MapResponse | null): Map<string, CrowdNow> {
  const out = new Map<string, CrowdNow>();
  if (!map) return out;
  const slot = map.slots[0] ?? '';
  for (const p of map.places) {
    const occ = p.occ[0] ?? 0;
    const open = !p.open || inWindow(slotIndex(slot), p.open);
    out.set(p.id, { occ, level: crowdLevel(occ), open });
  }
  return out;
}

/** A small crowd pill: a coloured dot and the word for the level. */
export function Crowd({ now, onPhoto = false }: { now: CrowdNow | undefined; onPhoto?: boolean }) {
  const { t } = useI18n();
  if (!now) return null;
  const cls = `${styles.crowd} ${onPhoto ? styles.crowdOnPhoto : ''}`;
  if (!now.open) return <span className={cls}>{t('place.closedNow')}</span>;
  return (
    <span className={cls}>
      <i className={styles.dot} style={{ background: LEVEL_COLOR[now.level] }} />
      {t(`street.${now.level}`)}
    </span>
  );
}

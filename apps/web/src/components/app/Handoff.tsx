'use client';

import type { Mode } from '@bheed/core';
import { ArrowUpRight } from 'lucide-react';
import { APP_NAME, handoffsFor, openHandoff, type Handoff, type Trip } from '@/lib/handoff';
import { useI18n } from '@/lib/i18n';
import styles from './app.module.css';
import { ModeIcon } from './icons';

/**
 * "Ride it" buttons: the app that knows the live trains, buses or cabs for this way of travelling.
 * On the ticket (tone "ink") they sit on black; on a mode card they are quiet links.
 */
export function HandoffLinks({
  mode,
  trip,
  boardStop,
  tone = 'ink',
}: {
  mode: Mode;
  trip: Trip;
  boardStop: string | null;
  tone?: 'ink' | 'plain';
}) {
  const { t } = useI18n();
  const handoffs = handoffsFor(mode, trip);
  if (handoffs.length === 0) return null;

  const label = (h: Handoff): { action: string; sub: string } => {
    switch (h.app) {
      case 'wimt':
        return {
          action: boardStop ? t('handoff.wimt', { stop: boardStop }) : t('handoff.wimtAny'),
          sub: APP_NAME.wimt,
        };
      case 'chalo':
        return {
          action: boardStop ? t('handoff.chalo', { stop: boardStop }) : t('handoff.chaloAny'),
          sub: APP_NAME.chalo,
        };
      case 'uber':
        return { action: t('handoff.uber'), sub: t('handoff.uberSub') };
      case 'rapido':
        return {
          action: mode === 'bike' ? t('handoff.rapidoBike') : t('handoff.rapido'),
          sub: APP_NAME.rapido,
        };
    }
  };

  return (
    <div
      className={`${styles.handoff} ${tone === 'ink' ? styles.handoffInk : styles.handoffPlain}`}
    >
      {handoffs.map((h) => {
        const { action, sub } = label(h);
        return (
          <a
            key={h.app}
            className={styles.handoffLink}
            href={h.url}
            target="_blank"
            rel="noopener noreferrer"
            data-app={h.app}
            onClick={(event) => {
              // Inside the Android app, launch the installed app directly (see openHandoff).
              if (process.env.NEXT_PUBLIC_BHEED_TARGET === 'mobile') {
                event.preventDefault();
                void openHandoff(h);
              }
            }}
          >
            <span className={styles.handoffIcon} aria-hidden="true">
              <ModeIcon mode={h.app === 'rapido' ? 'bike' : mode} size={18} />
            </span>
            <span className={styles.handoffText}>
              <b>{action}</b>
              <small>{sub}</small>
            </span>
            <ArrowUpRight size={18} strokeWidth={2} aria-hidden="true" />
          </a>
        );
      })}
    </div>
  );
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from './i18n';
import { NUDGE_MODES, planNudges, type NudgeMode } from './nudges';

const IS_MOBILE = process.env.NEXT_PUBLIC_BHEED_TARGET === 'mobile';
const MODE_KEY = 'bheed.nudges';
const ASKED_KEY = 'bheed.nudgesAsked';
const CHANNEL = 'nudges';
/** Lets the location prompt, the saved language and the city settle before planning. */
const SETTLE_MS = 3000;

export interface Nudges {
  mode: NudgeMode;
  setMode: (mode: NudgeMode) => void;
  /** Wanted, but the phone does not allow Bheed to send notifications. */
  blocked: boolean;
}

function savedMode(): NudgeMode {
  try {
    const saved = localStorage.getItem(MODE_KEY);
    return NUDGE_MODES.find((m) => m === saved) ?? 'half';
  } catch {
    return 'half';
  }
}

function askedBefore(): boolean {
  try {
    if (localStorage.getItem(ASKED_KEY) === '1') return true;
    localStorage.setItem(ASKED_KEY, '1');
  } catch {
    return true;
  }
  return false;
}

/**
 * Funny notifications in the Android app, planned on the phone a week ahead: no server, and no
 * network needed when they appear. The phone's permission is asked for once, when `ready`, and
 * again only when the person picks how often in More.
 */
export function useNudges({
  ready,
  lang,
  city,
  places,
  channelName,
  onOpen,
}: {
  ready: boolean;
  lang: Lang;
  city: string;
  /** Hidden gems of the city, in a steady order. */
  places: readonly { id: string; name: string }[];
  channelName: string;
  onOpen: (placeId: string) => void;
}): Nudges {
  const [mode, setModeState] = useState<NudgeMode | null>(null);
  const [blocked, setBlocked] = useState(false);
  const chosen = useRef(false);

  useEffect(() => setModeState(savedMode()), []);

  useEffect(() => {
    if (!IS_MOBILE || !ready || mode === null || city === '') return;
    let cancelled = false;
    const plan = async () => {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      let { display } = await LocalNotifications.checkPermissions();
      if (cancelled) return;
      if (mode !== 'off' && display !== 'granted' && (chosen.current || !askedBefore())) {
        ({ display } = await LocalNotifications.requestPermissions());
      }
      chosen.current = false;
      if (cancelled) return;
      setBlocked(mode !== 'off' && display !== 'granted');

      const { notifications: old } = await LocalNotifications.getPending();
      if (cancelled) return;
      if (old.length > 0) {
        await LocalNotifications.cancel({ notifications: old.map(({ id }) => ({ id })) });
      }
      if (cancelled || mode === 'off' || display !== 'granted') return;
      await LocalNotifications.createChannel({
        id: CHANNEL,
        name: channelName,
        importance: 3,
        visibility: 1,
      }).catch(() => undefined); // Android 7 has no channels.
      const nudges = planNudges({ now: new Date(), mode, lang, city, places });
      if (cancelled) return;
      await LocalNotifications.schedule({
        notifications: nudges.map(({ id, title, body, at, placeId }) => ({
          id,
          title,
          body,
          largeBody: body,
          channelId: CHANNEL,
          smallIcon: 'ic_stat_bheed',
          iconColor: '#E1261C',
          extra: { placeId },
          // A few minutes late is fine, and spares the phone an exact alarm.
          isExactNotification: false,
          isExactMandatory: false,
          schedule: { at, allowWhileIdle: true },
        })),
      });
    };
    const timer = window.setTimeout(
      () => void plan().catch((error: unknown) => console.warn('Nudges not planned', error)),
      chosen.current ? 0 : SETTLE_MS,
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [ready, mode, lang, city, places, channelName]);

  // Tapping a nudge about a place opens it. The plugin keeps the tap that started the app.
  useEffect(() => {
    if (!IS_MOBILE) return;
    let remove: (() => void) | undefined;
    let cancelled = false;
    void import('@capacitor/local-notifications').then(async ({ LocalNotifications }) => {
      const handle = await LocalNotifications.addListener(
        'localNotificationActionPerformed',
        ({ notification }) => {
          const { placeId } = (notification.extra ?? {}) as { placeId?: unknown };
          if (typeof placeId === 'string') onOpen(placeId);
        },
      );
      if (cancelled) void handle.remove();
      else remove = () => void handle.remove();
    });
    return () => {
      cancelled = true;
      remove?.();
    };
  }, [onOpen]);

  const setMode = useCallback((next: NudgeMode) => {
    chosen.current = next !== 'off';
    setModeState(next);
    try {
      localStorage.setItem(MODE_KEY, next);
    } catch {
      // Private mode: it goes back to every 30 minutes next time.
    }
  }, []);

  return { mode: mode ?? 'half', setMode, blocked };
}

'use client';

import { haversineKm, type LatLng } from '@bheed/core';
import { useCallback, useEffect, useState } from 'react';

export type LocationStatus = 'off' | 'asking' | 'on' | 'denied' | 'failed';

export interface LiveLocation {
  status: LocationStatus;
  point: LatLng | null;
  /** Ask for the position; the browser or phone shows its own permission prompt. */
  ask: () => void;
}

/** Set once the person has turned location on, for WebViews that cannot say so themselves. */
const KEY = 'bheed.location';
/** Set once the app has asked by itself, so a person who said no is not asked on every visit. */
const ASKED_KEY = 'bheed.locationAsked';
/** Smaller moves change nothing on screen. */
const MOVED_KM = 0.15;
const PERMISSION_DENIED = 1;

function remember(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: it is asked for again next time.
  }
}

/** Leave the asking to the buttons from now on. */
export function markLocationAsked() {
  try {
    localStorage.setItem(ASKED_KEY, '1');
  } catch {
    // Private mode: it asks once per visit.
  }
}

function wasAsked(): boolean {
  try {
    return localStorage.getItem(ASKED_KEY) === '1';
  } catch {
    return false;
  }
}

async function alreadyAllowed(): Promise<boolean> {
  try {
    const { state } = await navigator.permissions.query({ name: 'geolocation' });
    if (state !== 'prompt') return state === 'granted';
  } catch {
    // Older browsers cannot be asked: go by what was remembered.
  }
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * The person's position, followed while the app is on screen. It starts on its own when the person
 * allowed it before. Otherwise it asks by itself once, as soon as `mayPrompt` is true, and after that
 * only on `ask`. The position stays in the page.
 */
export function useLiveLocation(mayPrompt: boolean): LiveLocation {
  const [wanted, setWanted] = useState(false);
  const [status, setStatus] = useState<LocationStatus>('off');
  const [point, setPoint] = useState<LatLng | null>(null);

  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    let cancelled = false;
    void alreadyAllowed().then((allowed) => {
      if (cancelled) return;
      if (allowed) setWanted(true);
      else if (mayPrompt && !wasAsked()) {
        markLocationAsked();
        setStatus('asking');
        setWanted(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [mayPrompt]);

  useEffect(() => {
    if (!wanted) return;
    let watch: number | null = null;
    const stop = () => {
      if (watch !== null) navigator.geolocation.clearWatch(watch);
      watch = null;
    };
    const start = () => {
      if (watch !== null) return;
      watch = navigator.geolocation.watchPosition(
        ({ coords }) => {
          const next = { lat: coords.latitude, lng: coords.longitude };
          setPoint((last) => (last && haversineKm(last, next) < MOVED_KM ? last : next));
          setStatus('on');
          remember(true);
        },
        (error) => {
          if (error.code === PERMISSION_DENIED) {
            remember(false);
            setPoint(null);
            setStatus('denied');
            setWanted(false);
          } else {
            // A lost signal keeps the last position on screen.
            setStatus((s) => (s === 'on' ? s : 'failed'));
          }
        },
        { enableHighAccuracy: false, timeout: 15_000, maximumAge: 60_000 },
      );
    };
    const onVisibility = () => (document.visibilityState === 'visible' ? start() : stop());
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, [wanted]);

  const ask = useCallback(() => {
    markLocationAsked();
    if (!('geolocation' in navigator)) {
      setStatus('denied');
      return;
    }
    setStatus((s) => (s === 'on' ? s : 'asking'));
    // Off and on again, so asking after a failure starts a new watch.
    setWanted(false);
    window.setTimeout(() => setWanted(true), 0);
  }, []);

  return { status, point, ask };
}

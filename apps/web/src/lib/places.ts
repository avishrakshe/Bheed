import type { PlaceKind } from '@bheed/core';
import { useCallback, useEffect, useState } from 'react';
import type { MessageKey } from './i18n';

/** One glyph per kind of place, used where there is no photo yet. */
export const KIND_ICON: Record<PlaceKind, string> = {
  beach: '🏖️',
  mall: '🛍️',
  park: '🌳',
  market: '🧺',
  temple: '🛕',
  stadium: '🏟️',
  station: '🚉',
  monument: '🏛️',
  museum: '🖼️',
  palace: '🏰',
  fort: '🏯',
  stepwell: '🪜',
  lake: '🌊',
  nature: '⛰️',
  mosque: '🕌',
  heritage: '🏺',
};

/** The Explore filter chips and which kinds each one shows. */
export const CATEGORIES: { id: string; key: MessageKey; icon: string; kinds: PlaceKind[] | null }[] =
  [
    { id: 'all', key: 'explore.cat.all', icon: '✦', kinds: null },
    {
      id: 'heritage',
      key: 'explore.cat.heritage',
      icon: '🏛️',
      kinds: ['heritage', 'monument', 'stepwell', 'fort', 'palace', 'mosque'],
    },
    { id: 'temple', key: 'explore.cat.temple', icon: '🛕', kinds: ['temple', 'mosque'] },
    { id: 'royal', key: 'explore.cat.royal', icon: '👑', kinds: ['palace', 'fort'] },
    { id: 'stepwell', key: 'explore.cat.stepwell', icon: '🏺', kinds: ['stepwell'] },
    {
      id: 'nature',
      key: 'explore.cat.nature',
      icon: '🪷',
      kinds: ['lake', 'nature', 'park', 'beach'],
    },
    { id: 'museum', key: 'explore.cat.museum', icon: '🖼️', kinds: ['museum'] },
    {
      id: 'city',
      key: 'explore.cat.city',
      icon: '🧺',
      kinds: ['market', 'mall', 'stadium', 'station'],
    },
  ];

const SAVED_KEY = 'bheed.saved';
const CITY_KEY = 'bheed.city';

function readSaved(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

const listeners = new Set<(ids: string[]) => void>();

/** Places the person saved, kept on the device only and shared by every screen. */
export function useSaved() {
  const [saved, setSaved] = useState<string[]>([]);
  useEffect(() => {
    setSaved(readSaved());
    listeners.add(setSaved);
    return () => {
      listeners.delete(setSaved);
    };
  }, []);
  const toggle = useCallback((id: string) => {
    const current = readSaved();
    const next = current.includes(id) ? current.filter((x) => x !== id) : [id, ...current];
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(next.slice(0, 200)));
    } catch {
      // Private mode: saving just does not stick.
    }
    for (const listener of listeners) listener(next);
  }, []);
  return { saved, isSaved: (id: string) => saved.includes(id), toggle };
}

export function savedCity(fallback: string): string {
  try {
    return localStorage.getItem(CITY_KEY) ?? fallback;
  } catch {
    return fallback;
  }
}

export function rememberCity(cityId: string): void {
  try {
    localStorage.setItem(CITY_KEY, cityId);
  } catch {
    // ignore
  }
}

/** Google Maps directions to a point: opens the Maps app on phones. */
export const directionsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

export const instagramTagUrl = (tag: string) =>
  `https://www.instagram.com/explore/tags/${encodeURIComponent(tag)}/`;

/** Share sheet on phones, clipboard elsewhere. */
export async function sharePlace(name: string, text: string, url: string): Promise<void> {
  try {
    if (navigator.share) {
      await navigator.share({ title: name, text, url });
      return;
    }
    await navigator.clipboard?.writeText(`${name}: ${url}`);
  } catch {
    // Cancelled by the person: nothing to do.
  }
}

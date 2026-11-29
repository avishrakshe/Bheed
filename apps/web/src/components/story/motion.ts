'use client';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useLayoutEffect, useState, type DependencyList, type RefObject } from 'react';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

function useMedia(query: string, initial = false): boolean {
  const [matches, setMatches] = useState(initial);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}

export const useReducedMotion = (): boolean => useMedia('(prefers-reduced-motion: reduce)');

/** Phones and small tablets get the lighter scene. */
export const useLite = (): boolean => useMedia('(max-width: 820px), (pointer: coarse)');

/**
 * Build GSAP animations scoped to a section and revert them on unmount. Skipped entirely when
 * `enabled` is false (reduced motion), so the static layout is what people see.
 */
export function useGsap(
  scope: RefObject<HTMLElement | null>,
  build: (self: gsap.Context) => void,
  enabled: boolean,
  deps: DependencyList = [],
) {
  useIsoLayoutEffect(() => {
    if (!enabled || !scope.current) return;
    const context = gsap.context(build, scope.current);
    return () => context.revert();
  }, [enabled, ...deps]);
}

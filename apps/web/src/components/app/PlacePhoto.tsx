'use client';

/* eslint-disable @next/next/no-img-element -- remote Wikimedia photos in a static export */
import type { PlaceKind } from '@bheed/core';
import { useState } from 'react';
import { KindIcon } from './icons';
import styles from './app.module.css';

/** A place photo that fades in when it has loaded, with a soft placeholder until then. */
export function PlacePhoto({
  src,
  alt,
  kind,
  eager = false,
  className,
}: {
  src: string | null | undefined;
  alt: string;
  kind: PlaceKind;
  eager?: boolean;
  className?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={styles.photoEmpty} aria-hidden="true">
        <KindIcon kind={kind} size={30} />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      ref={(el) => {
        // Cached photos can finish before React attaches onLoad.
        if (el?.complete && el.naturalWidth > 0 && !loaded) setLoaded(true);
      }}
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      style={{ opacity: loaded ? 1 : 0, transition: 'opacity 0.5s ease' }}
    />
  );
}

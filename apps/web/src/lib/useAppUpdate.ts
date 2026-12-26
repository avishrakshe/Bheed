'use client';

import { useCallback, useEffect, useState } from 'react';
import { isNewer, latestRelease } from './release';

/** Version of the installed Android app, set by scripts/mobile.mjs; empty on the website. */
const INSTALLED = process.env.NEXT_PUBLIC_APP_VERSION ?? '';
const HOUR = 3_600_000;
/** GitHub allows 60 lookups an hour per network, which phones on mobile data share. */
const CHECK_EVERY = 6 * HOUR;
/** "Later" hides a version for this long. */
const REMIND_AFTER = 72 * HOUR;
const FOUND_KEY = 'bheed.latestVersion';
const LATER_KEY = 'bheed.updateLater';

interface Stamp {
  version: string;
  at: number;
}

function read(key: string): Stamp | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as Stamp | null;
  } catch {
    return null;
  }
}

function write(key: string, version: string) {
  try {
    localStorage.setItem(key, JSON.stringify({ version, at: Date.now() } satisfies Stamp));
  } catch {
    // Storage blocked: it is looked up again next time.
  }
}

/** The newer version to offer, if any. The app is not from a store, so nothing else tells people. */
export function useAppUpdate(): { version: string | null; later: () => void } {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    if (!INSTALLED) return;
    const controller = new AbortController();
    const offer = (latest: string) => {
      const later = read(LATER_KEY);
      const hidden = later?.version === latest && Date.now() - later.at < REMIND_AFTER;
      setVersion(isNewer(latest, INSTALLED) && !hidden ? latest : null);
    };
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      const known = read(FOUND_KEY);
      if (known) offer(known.version);
      if (known && Date.now() - known.at < CHECK_EVERY) return;
      void latestRelease(controller.signal).then((release) => {
        if (!release || controller.signal.aborted) return;
        write(FOUND_KEY, release.version);
        offer(release.version);
      });
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  const later = useCallback(() => {
    if (version) write(LATER_KEY, version);
    setVersion(null);
  }, [version]);

  return { version, later };
}

import { useEffect } from 'react';
import { deviceId } from './device';

// Same base URL rules as lib/api.ts: same-origin /api on Vercel, the deployed API elsewhere.
const BASE_URL = (process.env.NEXT_PUBLIC_API_URL || '/api').replace(/\/+$/, '');
/** The website and the Android app are counted apart, never together. */
const PLATFORM = process.env.NEXT_PUBLIC_BHEED_TARGET === 'mobile' ? 'app' : 'web';

let last = { page: '', at: 0 };

/**
 * Count one page or screen view. Fire-and-forget: it never throws, never blocks the page and
 * sends only the page name, the platform and the anonymous device id (lib/device.ts).
 */
export function trackView(page: string): void {
  if (typeof window === 'undefined' || process.env.NODE_ENV !== 'production') return;
  // React may run an effect twice for the same screen; one view is enough.
  const now = Date.now();
  if (last.page === page && now - last.at < 1500) return;
  last = { page, at: now };
  try {
    void fetch(`${BASE_URL}/view/`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ deviceId: deviceId(), platform: PLATFORM, page }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Analytics must never break the page.
  }
}

/** Count a view of `page` whenever it changes. */
export function useTrackView(page: string): void {
  useEffect(() => trackView(page), [page]);
}

import { epochSeconds } from '@bheed/core';
import type { Logger } from './log';
import type { Store } from './store/types';

/** One public Instagram post found by hashtag: a reel (video) or a photo. */
export interface Reel {
  id: string;
  mediaType: 'VIDEO' | 'IMAGE';
  /** Direct media file on Instagram's CDN (signed; it expires after a few days). */
  mediaUrl: string;
  permalink: string;
  caption: string;
  timestamp: string;
  likes: number | null;
  comments: number | null;
}

export interface ReelSource {
  /** False until an Instagram Business account and Graph API token are configured. */
  readonly configured: boolean;
  reels(tag: string): Promise<Reel[]>;
}

export const noReels: ReelSource = { configured: false, reels: async () => [] };

const CACHE_SECONDS = 6 * 3600;
const MAX_CAPTION = 400;

interface GraphMedia {
  id: string;
  media_type?: string;
  media_url?: string;
  permalink?: string;
  caption?: string;
  timestamp?: string;
  like_count?: number;
  comments_count?: number;
}

/**
 * Instagram Graph API hashtag search (https://developers.facebook.com/docs/instagram-platform/
 * instagram-graph-api/reference/ig-hashtag-search). Needs an Instagram Business or Creator account
 * linked to a Facebook Page, its id (IG_USER_ID) and a long-lived token with
 * instagram_basic + instagram_manage_insights (IG_ACCESS_TOKEN). Meta allows 30 unique hashtags
 * per account per 7 days, so callers pass only fixed tags and results are cached for 6 hours.
 */
export function instagramReels({
  token,
  userId,
  version = 'v24.0',
  store,
  log,
  now,
  fetchImpl = fetch,
}: {
  token: string;
  userId: string;
  version?: string;
  store: Store;
  log: Logger;
  now: () => Date;
  fetchImpl?: typeof fetch;
}): ReelSource {
  const graph = `https://graph.facebook.com/${version}`;

  async function call<T>(path: string, params: Record<string, string>): Promise<T> {
    const url = new URL(`${graph}${path}`);
    url.search = new URLSearchParams({
      ...params,
      user_id: userId,
      access_token: token,
    }).toString();
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(8000) });
    const body = (await response.json().catch(() => null)) as T & { error?: { message?: string } };
    if (!response.ok) throw new Error(body?.error?.message ?? `Graph API ${response.status}`);
    return body;
  }

  async function fetchTag(tag: string): Promise<Reel[]> {
    const search = await call<{ data?: { id: string }[] }>('/ig_hashtag_search', { q: tag });
    const hashtagId = search.data?.[0]?.id;
    if (!hashtagId) return [];
    const fields = 'id,media_type,media_url,permalink,caption,timestamp,like_count,comments_count';
    const [top, recent] = await Promise.all(
      ['top_media', 'recent_media'].map((edge) =>
        call<{ data?: GraphMedia[] }>(`/${hashtagId}/${edge}`, { fields, limit: '50' }).catch(
          () => ({ data: [] as GraphMedia[] }),
        ),
      ),
    );
    const seen = new Set<string>();
    const reels: Reel[] = [];
    for (const m of [...(top?.data ?? []), ...(recent?.data ?? [])]) {
      if (seen.has(m.id) || !m.media_url || !m.permalink) continue;
      if (m.media_type !== 'VIDEO' && m.media_type !== 'IMAGE') continue;
      seen.add(m.id);
      reels.push({
        id: m.id,
        mediaType: m.media_type,
        mediaUrl: m.media_url,
        permalink: m.permalink,
        caption: (m.caption ?? '').slice(0, MAX_CAPTION),
        timestamp: m.timestamp ?? '',
        likes: m.like_count ?? null,
        comments: m.comments_count ?? null,
      });
    }
    // Reels first, then the most liked.
    return reels.sort(
      (a, b) =>
        Number(b.mediaType === 'VIDEO') - Number(a.mediaType === 'VIDEO') ||
        (b.likes ?? 0) - (a.likes ?? 0),
    );
  }

  return {
    configured: true,
    async reels(tag) {
      const key = `IG#${tag}`;
      const cached = await store.getCache<Reel[]>(key);
      if (cached) return cached;
      try {
        const reels = await fetchTag(tag);
        await store.putCache(key, reels, epochSeconds(now()) + CACHE_SECONDS);
        return reels;
      } catch (error) {
        log.warn('instagram_failed', { tag, error: String(error) });
        return [];
      }
    },
  };
}

/** Reels from IG_ACCESS_TOKEN / IG_USER_ID / IG_GRAPH_VERSION, or none when they are not set. */
export function reelsFromEnv(
  env: NodeJS.ProcessEnv,
  deps: { store: Store; log: Logger; now: () => Date },
): ReelSource {
  const token = env.IG_ACCESS_TOKEN?.trim();
  const userId = env.IG_USER_ID?.trim();
  if (!token || !userId) return noReels;
  return instagramReels({
    token,
    userId,
    version: env.IG_GRAPH_VERSION?.trim() || undefined,
    ...deps,
  });
}

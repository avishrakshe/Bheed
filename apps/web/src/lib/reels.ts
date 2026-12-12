/**
 * Instagram reels of Gujarat's hidden spots, shown with Instagram's own embed player
 * (https://www.instagram.com/reel/<code>/embed/). Embedding a public reel needs no account, token
 * or payment, and the creator stays credited inside the player.
 *
 * Only reels that play inside the embed are listed. Instagram will not play reels set to licensed
 * music in an embed (it shows "Watch on Instagram" and opens its own app instead), so those are
 * left out. Every code here was checked to play inline. To add one, paste the code from the reel's
 * link (instagram.com/reel/<code>/) after checking that its embed plays.
 *
 * Live reels by hashtag (GET /api/reels) are added on top when the API has an Instagram Graph
 * token (IG_ACCESS_TOKEN, IG_USER_ID); without one, this list is the feed.
 */
export interface CuratedReel {
  /** Shortcode from instagram.com/reel/<code>/. */
  code: string;
  /** Instagram handle of the creator, without @. */
  creator: string;
  /** Our own one-line title for the spot (not the creator's caption). */
  title: string;
  /** City the spot is in or near; null for reels that tour the whole state. */
  cityId: string | null;
  /** A place in Bheed's data, so "Details" can open its page. */
  placeId?: string;
  /** Google Maps search for directions, when the reel is about one spot. */
  maps?: string;
}

export const CURATED_REELS: CuratedReel[] = [
  {
    code: 'DbQaqBSzEt_',
    creator: 'hello.barodians',
    title: 'Mandan Lake, a one-day escape from Vadodara',
    cityId: 'vadodara',
    maps: 'Mandan Lake, Gujarat',
  },
  {
    code: 'DbdaQSuIy3w',
    creator: 'i.amkrunal',
    title: 'Hidden gems around Vadodara',
    cityId: 'vadodara',
  },
  {
    code: 'Df7NVwLv2BQ',
    creator: 'rajukanneboina',
    title: 'A rainforest walk beside the Statue of Unity',
    cityId: 'ektanagar',
    maps: 'Ekta Nagar, Gujarat',
  },
  {
    code: 'DcQSb1ISx_t',
    creator: 'hikewithpk',
    title: 'The green, misty side of Dang and Saputara',
    cityId: 'saputara',
    maps: 'Saputara, Gujarat',
  },
  {
    code: 'Dcv2FApiYZy',
    creator: 'jatingandhi_43',
    title: 'Bardipada Sarovar, still water in the Dang forest',
    cityId: 'saputara',
    maps: 'Bardipada, Dang, Gujarat',
  },
  {
    code: 'DShO4IQDB7i',
    creator: 'thetasteofindia_zainab',
    title: 'Aravalli Trails, a hill hideout near Palanpur',
    cityId: 'patan',
    maps: 'Aravalli Trails, Palanpur',
  },
  {
    code: 'DF2SrONsvKw',
    creator: 'indiahiddengems',
    title: 'Gujarat in a minute: from the white Rann to the coast',
    cityId: 'bhuj',
  },
  {
    code: 'Det0bkWo4JC',
    creator: 'anoopchandran006',
    title: 'Random, beautiful corners of Gujarat',
    cityId: null,
  },
];

export const reelEmbedUrl = (code: string) => `https://www.instagram.com/reel/${code}/embed/`;
export const reelUrl = (code: string) => `https://www.instagram.com/reel/${code}/`;
export const mapsSearchUrl = (query: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

/** Shortcode from a post or reel permalink, e.g. https://www.instagram.com/reel/ABC/ → ABC. */
export function shortcodeOf(permalink: string): string | null {
  return /instagram\.com\/(?:reel|reels|p|tv)\/([\w-]+)/.exec(permalink)?.[1] ?? null;
}

/** The city's own reels first, then the rest of Gujarat, in list order. */
export function reelsFor(cityId: string, reels: CuratedReel[] = CURATED_REELS): CuratedReel[] {
  return [...reels.filter((r) => r.cityId === cityId), ...reels.filter((r) => r.cityId !== cityId)];
}

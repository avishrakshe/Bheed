import { haversineKm, type LatLng } from '@bheed/core';
import { regionOf } from './region';

/**
 * Hidden gems: Instagram reels posted under a city's hidden-gem hashtags, shown with Instagram's own embed player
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
    code: 'DQwSbMVjHIp',
    creator: 'uncover_gujarat',
    title: 'Tambekar Wada, Vidyadhar Vav and an ancient baobab',
    cityId: 'vadodara',
    placeId: 'tambekar-wada-frescoes',
    maps: 'Tambekar Wada, Vadodara',
  },
  {
    code: 'DHsRix-pzq_',
    creator: '_sumit.vlogs_',
    title: 'An old, peaceful temple in Vadodara',
    cityId: 'vadodara',
  },
  {
    code: 'DazOAmvoXn6',
    creator: 'divyaaa_diaries',
    title: 'A quiet pool among the rocks near Pavagadh',
    cityId: 'vadodara',
    maps: 'Pavagadh, Gujarat',
  },
  {
    code: 'DaC9VnEzTr9',
    creator: 'vadodara.vibez',
    title: 'River rapids 25 km from Vadodara',
    cityId: 'vadodara',
  },
  {
    code: 'DgCLw8LojoS',
    creator: 'nikhilkeswaniii',
    title: 'The “Mini Kashmir” of Vadodara',
    cityId: 'vadodara',
  },
  {
    code: 'DUv3xvZkzQl',
    creator: 'gujju_vloggers_',
    title: 'A hidden sculpture park, after dark',
    cityId: 'vadodara',
  },
  {
    code: 'DbVlysgzGKo',
    creator: 'hello.barodians',
    title: 'Vishal Khadi, a riverside forest campsite',
    cityId: 'vadodara',
    maps: 'Vishal Khadi Campsite, Gujarat',
  },
  {
    code: 'DLbidT_huTd',
    creator: 'mumbai_musafir',
    title: 'Hasnabad, a Mughal-style mausoleum in Mazgaon',
    cityId: 'mumbai',
    maps: 'Hasnabad, Mazgaon, Mumbai',
  },
  {
    code: 'C-y9YiAoEj6',
    creator: 'traveller_pawan001',
    title: 'Kwan Kung, the only Chinese temple in Mumbai',
    cityId: 'mumbai',
    maps: 'Kwan Kung Temple, Mazgaon, Mumbai',
  },
  {
    code: 'DF2oH8Yye_G',
    creator: 'thekhanstories',
    title: 'Ranwar, the village inside Bandra',
    cityId: 'mumbai',
    maps: 'Ranwar Village, Bandra West, Mumbai',
  },
  {
    code: 'DYurZ5uoQ1v',
    creator: 'urvi_aurum',
    title: 'Mandapeshwar Caves, which changed religion three times',
    cityId: 'mumbai',
    placeId: 'mandapeshwar-caves',
    maps: 'Mandapeshwar Caves, Borivali, Mumbai',
  },
  {
    code: 'DZ-cziqgUaI',
    creator: 'livewithshruu',
    title: 'Banganga Tank, the mini Banaras of Mumbai',
    cityId: 'mumbai',
    placeId: 'banganga-tank',
    maps: 'Banganga Tank, Walkeshwar, Mumbai',
  },
  {
    code: 'DhUeGPMzfnX',
    creator: 'mformumbai',
    title: 'A free palm garden with 800 trees',
    cityId: 'mumbai',
  },
  {
    code: 'DLzSm5cz7Rx',
    creator: 'travelwithbrahmi',
    title: 'Arjun Kada, a quiet waterfall near Kharghar',
    cityId: 'mumbai',
    maps: 'Arjun Kada Waterfall, Kharghar',
  },
  {
    code: 'Dgfxv9Opbky',
    creator: 'nirmalkevlog',
    title: 'The hidden lake of Kalwa',
    cityId: 'mumbai',
    maps: 'Kalwa Dam, Thane',
  },
  {
    code: 'C9WdgKJNqQW',
    creator: 'unexplored_vasai',
    title: 'The old wooden bridge walk in Vasai',
    cityId: 'mumbai',
  },
  {
    code: 'DNxoGgh5j4b',
    creator: 'travelwithbrahmi',
    title: 'The hidden falls around Adai, Navi Mumbai',
    cityId: 'mumbai',
    maps: 'Adai Waterfall, Navi Mumbai',
  },
  {
    code: 'DhPSyQBqrSZ',
    creator: 'pratiksha.journeys_',
    title: 'A morning at Banganga and Walkeshwar',
    cityId: 'mumbai',
    placeId: 'banganga-tank',
    maps: 'Banganga Tank, Walkeshwar, Mumbai',
  },
  {
    code: 'DOlEzkNk7IW',
    creator: 'travelwithbrahmi',
    title: 'Morbe Dam, green hills beyond Panvel',
    cityId: 'mumbai',
    maps: 'Morbe Dam, Maharashtra',
  },
  {
    code: 'DCB-0ZkvjFr',
    creator: 'harimohanty',
    title: 'Kanheri Caves, deep in the national park',
    cityId: 'mumbai',
    placeId: 'kanheri-caves',
    maps: 'Kanheri Caves, Mumbai',
  },
  {
    code: 'Dg1edngOC5w',
    creator: 'the.local.findss',
    title: 'Mahadji Shinde Chhatri, a royal memorial in Wanowrie',
    cityId: 'pune',
    placeId: 'shinde-chhatri',
    maps: 'Mahadji Shinde Chhatri, Pune',
  },
  {
    code: 'DZphpVfNF-K',
    creator: 'just_punerivibes',
    title: 'Lakaki Lake, a quiet pond near FC Road',
    cityId: 'pune',
    maps: 'Lakaki Lake, Model Colony, Pune',
  },
  {
    code: 'DfUxyIjtlf7',
    creator: 'sanket.thopte',
    title: 'Baneshwar, a forest temple with a waterfall',
    cityId: 'pune',
    placeId: 'baneshwar',
    maps: 'Baneshwar Temple, Nasrapur',
  },
  {
    code: 'DT4B8DsCDhh',
    creator: 'namaskarmandali',
    title: 'A short temple trek just outside Pune',
    cityId: 'pune',
  },
  {
    code: 'DZQID-BNELS',
    creator: 'wanderlustsagar',
    title: 'A morning at Lakaki Lake',
    cityId: 'pune',
    maps: 'Lakaki Lake, Model Colony, Pune',
  },
  {
    code: 'DgP09tTzn4i',
    creator: 'noberodotcom',
    title: 'A hidden corner of Pune',
    cityId: 'pune',
  },
  {
    code: 'DcYZ2MxS_RM',
    creator: 'exploring.nashik_',
    title: 'A hidden spot around Nashik',
    cityId: 'nashik',
  },
  {
    code: 'Dc_DYpcNqgv',
    creator: 'vivek.jadhavv',
    title: 'A waterfall 45 km from Nashik',
    cityId: 'nashik',
  },
  {
    code: 'DftUGBoohy2',
    creator: 'vini___27',
    title: 'A sunset spot in Nashik',
    cityId: 'nashik',
  },
  {
    code: 'DYH8EdjB0Vc',
    creator: 'sambhajinagar.stories',
    title: 'A hidden place near Chhatrapati Sambhajinagar',
    cityId: 'sambhajinagar',
  },
  {
    code: 'Dbsre2LSEhE',
    creator: 'akankshabudhwant',
    title: 'The hidden waterfall of Chhatrapati Sambhajinagar',
    cityId: 'sambhajinagar',
  },
  {
    code: 'DaewwUUsRjz',
    creator: 'arbazykhan',
    title: 'Aurangabad Caves, on the hill behind the city',
    cityId: 'sambhajinagar',
    placeId: 'aurangabad-caves',
    maps: 'Aurangabad Caves',
  },
  {
    code: 'Dg5E4vqS5Qo',
    creator: 'ijanagal',
    title: 'The Waghur backwater at Shingait',
    cityId: 'jalgaon',
    placeId: 'waghur-dam',
    maps: 'Waghur Dam, Jalgaon',
  },
  {
    code: 'Df_E5AhIO7K',
    creator: 'kas.kay.rav',
    title: 'Aare Ware, the beach drive to Ganpatipule',
    cityId: 'ratnagiri',
    maps: 'Aare Ware Beach, Ratnagiri',
  },
  {
    code: 'DS2cuvLD8mK',
    creator: 'stories_withmahesh',
    title: 'Nivati, a hidden beach near Malvan',
    cityId: 'sindhudurg',
    maps: 'Nivati Beach, Sindhudurg',
  },
  {
    code: 'CfbU-GSOnYi',
    creator: 'sanchitthakurvlogs__',
    title: 'A hidden waterfall at Masure, 22 km from Malvan',
    cityId: 'sindhudurg',
    maps: 'Masure, Sindhudurg',
  },
  {
    code: 'C4dQKn3NcOB',
    creator: 'thisbossgirll',
    title: 'Sateri and other corners of Kolhapur',
    cityId: 'kolhapur',
  },
  {
    code: 'DcLxkQ2nBlr',
    creator: 'theroaringnews',
    title: 'Sundi Waterfall, the monsoon side of Chandgad',
    cityId: 'kolhapur',
    maps: 'Sundi Waterfall, Chandgad',
  },
  {
    code: 'Dc0ZvZRoaET',
    creator: 'sanketghunake_',
    title: 'A hidden place near Kolhapur',
    cityId: 'kolhapur',
  },
  {
    code: 'Cy5raOAI46D',
    creator: '_adventure_diaries01',
    title: 'Sonjai, the hilltop temple above Wai',
    cityId: 'satara',
    maps: 'Sonjai Temple, Wai',
  },
  {
    code: 'DcSgdMRBZkw',
    creator: 'beingsanglikarofficial',
    title: 'A place 80 km from Satara, worth the drive',
    cityId: 'satara',
  },
  {
    code: 'DR_cB6sDNJN',
    creator: 'aaye_diwane',
    title: 'Seven hidden places in and around Nagpur',
    cityId: 'nagpur',
  },
  {
    code: 'DYvzlIFMeUt',
    creator: 'ankushjizilwar',
    title: 'Karpur Baoli, the stepwell of Ramtek',
    cityId: 'nagpur',
    maps: 'Karpur Baoli, Ramtek',
  },
  {
    code: 'DcGbIAWqvPZ',
    creator: 'wardhawow',
    title: 'Chandrabhaga dam, a still lake outside Nagpur',
    cityId: 'nagpur',
    placeId: 'chandrabhaga-dam-nagpur',
  },
  {
    code: 'Df4fZSWTEL8',
    creator: 'this.is.nagpur',
    title: 'The Central Museum, one of the oldest in India',
    cityId: 'nagpur',
    placeId: 'nagpur-central-museum',
    maps: 'Nagpur Central Museum',
  },
  {
    code: 'DcvsjmUTmt5',
    creator: 'aaryakshatriya',
    title: 'Ghogra Mahadev, a temple by the river',
    cityId: 'nagpur',
    maps: 'Ghogra Mahadev Temple, Nagpur',
  },
  {
    code: 'DgIBhqpTVOg',
    creator: 'this.is.nagpur',
    title: 'A Japanese temple in Nagpur',
    cityId: 'nagpur',
  },
  {
    code: 'DZWpM3CNMXY',
    creator: 'aaye_diwane',
    title: 'A hidden gem near Nagpur',
    cityId: 'nagpur',
  },
  {
    code: 'Df6tooLO5gd',
    creator: 'ishita.dive',
    title: 'The old town of Pauni on the Wainganga',
    cityId: 'bhandara',
    maps: 'Pauni, Bhandara',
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

/** Other names people use for a city in captions. */
const ALSO_CALLED: Record<string, readonly string[]> = {
  mumbai: ['bombay'],
  vadodara: ['baroda'],
  ahmedabad: ['amdavad'],
  bhuj: ['kutch'],
  sambhajinagar: ['aurangabad'],
  ahilyanagar: ['ahmednagar'],
  dharashiv: ['osmanabad'],
  sindhudurg: ['konkan'],
  ratnagiri: ['konkan'],
};

/** True when a caption names the city, so a post under a shared hashtag belongs to it. */
export function mentionsCity(caption: string, city: { id: string; name: string }): boolean {
  const text = caption.toLowerCase();
  // "Nashik & Trimbak" is posted as either; a very short part ("Gir") would match other words.
  const parts = city.name
    .toLowerCase()
    .split(/[&,()]/)
    .map((part) => part.trim())
    .filter((part) => part.length > 3);
  return [...parts, ...(ALSO_CALLED[city.id] ?? [])].some((n) => text.includes(n));
}

/** With fewer reels than this, a city's feed goes on with the rest of its region. */
const ENOUGH = 5;

/**
 * The city's own reels; a city with only a few is followed by others from the same state, the
 * nearest cities first.
 */
export function reelsFor(
  cityId: string,
  reels: CuratedReel[] = CURATED_REELS,
  cities: readonly (LatLng & { id: string })[] = [],
): CuratedReel[] {
  const own = reels.filter((r) => r.cityId === cityId);
  if (own.length >= ENOUGH) return own;
  const region = regionOf(cityId);
  const here = cities.find((c) => c.id === cityId);
  const kmTo = (id: string | null): number => {
    const city = cities.find((c) => c.id === id);
    return here && city ? haversineKm(here, city) : Infinity;
  };
  const others = reels
    // Reels of a whole state (no city) are all from Gujarat.
    .filter((r) => r.cityId !== cityId && (r.cityId ? regionOf(r.cityId) : 'gujarat') === region)
    .map((r) => ({ r, km: kmTo(r.cityId) }))
    .sort((a, b) => (a.km === b.km ? 0 : a.km - b.km));
  return [...own, ...others.map(({ r }) => r)];
}

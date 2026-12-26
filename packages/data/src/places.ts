import type { Curves, Exposure, Place, PlaceKind, SlotWindow } from '@bheed/core';
import { HOURS, PROFILES } from './curves';
import { GUJARAT, MAHARASHTRA, MUMBAI, type PlaceMedia } from './gujarat';

interface PlaceSeed {
  id: string;
  name: string;
  kind: PlaceKind;
  lat: number;
  lng: number;
  appCapacity: number;
  typicalPlansPeak: number;
  /** How full it gets next to a famous place of its kind, 0..1; 1 when left out. */
  busyness?: number;
}

const KIND_DEFAULTS: Record<PlaceKind, { curves: Curves; exposure: Exposure; open?: SlotWindow }> =
  {
    beach: { curves: PROFILES.seaFace, exposure: 'outdoor' },
    mall: { curves: PROFILES.mall, exposure: 'indoor', open: HOURS.mall },
    park: { curves: PROFILES.park, exposure: 'outdoor', open: HOURS.park },
    market: { curves: PROFILES.market, exposure: 'outdoor', open: HOURS.market },
    temple: { curves: PROFILES.temple, exposure: 'indoor', open: HOURS.temple },
    stadium: { curves: PROFILES.stadium, exposure: 'outdoor' },
    station: { curves: PROFILES.station, exposure: 'transit' },
    monument: { curves: PROFILES.monument, exposure: 'outdoor' },
    museum: { curves: PROFILES.museum, exposure: 'indoor', open: HOURS.museum },
    palace: { curves: PROFILES.palace, exposure: 'indoor', open: HOURS.palace },
    fort: { curves: PROFILES.heritage, exposure: 'outdoor', open: HOURS.heritage },
    stepwell: { curves: PROFILES.heritage, exposure: 'outdoor', open: HOURS.heritage },
    heritage: { curves: PROFILES.heritage, exposure: 'outdoor', open: HOURS.heritage },
    lake: { curves: PROFILES.lake, exposure: 'outdoor', open: HOURS.lake },
    nature: { curves: PROFILES.nature, exposure: 'outdoor', open: HOURS.heritage },
    mosque: { curves: PROFILES.temple, exposure: 'indoor', open: HOURS.temple },
    campus: { curves: PROFILES.campus, exposure: 'outdoor' },
  };

/**
 * An imported place as a destination. Its size and how full it gets follow how well known it is
 * (the number of Wikipedia languages that cover it), and hidden gems are quieter still: a forgotten
 * tomb does not fill up like a famous palace. These are starting points that reports correct.
 */
function importedSeed(p: PlaceMedia): PlaceSeed {
  const fame = Math.min(1, p.popularity / 40);
  return {
    id: p.id,
    name: p.name,
    kind: p.kind,
    lat: p.lat,
    lng: p.lng,
    appCapacity: p.kind === 'station' ? 600 : Math.round(180 + fame * 220),
    typicalPlansPeak: Math.round(10 + fame * 28),
    busyness: p.kind === 'station' ? 1 : p.hidden ? 0.5 + fame * 0.3 : 0.75 + fame * 0.25,
  };
}

const scaled = (curves: Curves, by: number): Curves => ({
  weekday: curves.weekday.map((x) => x * by),
  weekend: curves.weekend.map((x) => x * by),
});

/** Compact seed: id, name, kind, lat, lng, app capacity, typical plans at peak. */
type Row = [string, string, PlaceKind, number, number, number, number];
const rows = (list: readonly Row[]): PlaceSeed[] =>
  list.map(([id, name, kind, lat, lng, appCapacity, typicalPlansPeak]) => ({
    id,
    name,
    kind,
    lat,
    lng,
    appCapacity,
    typicalPlansPeak,
  }));

/** More destinations, added in the compact form. Coordinates are the main entrance or centre. */
const MORE: Record<string, readonly Row[]> = {
  mumbai: [
    ['gateway-of-india', 'Gateway of India', 'monument', 18.922, 72.8347, 360, 34],
    ['girgaum-chowpatty', 'Girgaum Chowpatty', 'beach', 18.9548, 72.8136, 320, 30],
    ['worli-sea-face', 'Worli Sea Face', 'beach', 19.0095, 72.8155, 260, 22],
    ['carter-road', 'Carter Road, Bandra', 'beach', 19.07, 72.8215, 240, 24],
    ['versova-beach', 'Versova Beach', 'beach', 19.1351, 72.8128, 220, 16],
    ['aksa-beach', 'Aksa Beach, Malad', 'beach', 19.1763, 72.7955, 240, 18],
    ['haji-ali', 'Haji Ali Dargah', 'temple', 18.9827, 72.8089, 300, 26],
    ['mahalaxmi-temple', 'Mahalaxmi Temple', 'temple', 18.9772, 72.8066, 260, 24],
    ['babulnath', 'Babulnath Temple', 'temple', 18.959, 72.8095, 200, 16],
    ['mount-mary', 'Mount Mary Basilica, Bandra', 'temple', 19.0466, 72.8227, 220, 16],
    ['iskcon-juhu', 'ISKCON Temple, Juhu', 'temple', 19.1131, 72.8267, 260, 22],
    ['shivaji-park', 'Shivaji Park, Dadar', 'park', 19.0269, 72.8384, 320, 24],
    ['hanging-gardens', 'Hanging Gardens, Malabar Hill', 'park', 18.9563, 72.805, 220, 16],
    ['byculla-zoo', 'Byculla Zoo (Rani Baug)', 'park', 18.979, 72.8348, 300, 22],
    ['powai-lake', 'Powai Lake', 'park', 19.1265, 72.9055, 240, 18],
    ['csmvs-museum', 'CSMVS Museum, Fort', 'museum', 18.9269, 72.8327, 220, 14],
    ['nehru-science-centre', 'Nehru Science Centre, Worli', 'museum', 18.9905, 72.8186, 220, 14],
    ['infiniti-malad', 'Infiniti Mall, Malad', 'mall', 19.1845, 72.8341, 300, 26],
    ['inorbit-malad', 'Inorbit Mall, Malad', 'mall', 19.1728, 72.8358, 300, 24],
    ['oberoi-mall', 'Oberoi Mall, Goregaon', 'mall', 19.1738, 72.8606, 280, 22],
    ['phoenix-kurla', 'Phoenix Marketcity, Kurla', 'mall', 19.0866, 72.8889, 320, 28],
    ['jio-world-drive', 'Jio World Drive, BKC', 'mall', 19.0646, 72.8677, 260, 20],
    ['linking-road', 'Linking Road, Bandra', 'market', 19.0632, 72.8336, 260, 22],
    ['colaba-causeway', 'Colaba Causeway', 'market', 18.9155, 72.8257, 260, 22],
    ['lokhandwala-market', 'Lokhandwala Market, Andheri', 'market', 19.1414, 72.8275, 220, 16],
    ['bandra-station', 'Bandra Station', 'station', 19.0544, 72.8406, 600, 26],
    ['kurla-station', 'Kurla Station', 'station', 19.0656, 72.8793, 600, 26],
    ['thane-station', 'Thane Station', 'station', 19.186, 72.975, 600, 28],
    ['ghatkopar-station', 'Ghatkopar Station', 'station', 19.0864, 72.9081, 600, 26],
    ['borivali-station', 'Borivali Station', 'station', 19.229, 72.8573, 600, 26],
    ['churchgate-station', 'Churchgate Station', 'station', 18.9353, 72.827, 600, 26],
  ],
  pune: [
    ['shaniwar-wada', 'Shaniwar Wada', 'fort', 18.5195, 73.8553, 260, 20],
    ['aga-khan-palace', 'Aga Khan Palace', 'museum', 18.5524, 73.9015, 200, 12],
    ['saras-baug', 'Saras Baug', 'park', 18.5003, 73.8526, 240, 18],
    ['fc-road', 'FC Road', 'market', 18.5236, 73.8411, 240, 18],
    ['amanora-mall', 'Amanora Mall, Hadapsar', 'mall', 18.5185, 73.9347, 280, 20],
    ['pune-station', 'Pune Station', 'station', 18.5289, 73.8744, 500, 20],
  ],
  delhi: [
    ['red-fort', 'Red Fort', 'monument', 28.6562, 77.241, 360, 30],
    ['qutub-minar', 'Qutub Minar', 'monument', 28.5245, 77.1855, 320, 26],
    ['lotus-temple', 'Lotus Temple', 'temple', 28.5535, 77.2588, 300, 22],
    ['akshardham', 'Akshardham', 'temple', 28.6127, 77.2773, 360, 28],
    ['lodhi-garden', 'Lodhi Garden', 'park', 28.5931, 77.2197, 260, 18],
    ['sarojini-nagar', 'Sarojini Nagar Market', 'market', 28.577, 77.199, 260, 22],
    ['hauz-khas-village', 'Hauz Khas Village', 'market', 28.5535, 77.194, 220, 18],
    ['ndls-station', 'New Delhi Station', 'station', 28.643, 77.2195, 600, 26],
  ],
  bengaluru: [
    ['bangalore-palace', 'Bangalore Palace', 'monument', 12.9987, 77.5921, 260, 18],
    ['vidhana-soudha', 'Vidhana Soudha', 'monument', 12.9794, 77.5907, 220, 14],
    ['iskcon-bangalore', 'ISKCON Temple, Rajajinagar', 'temple', 13.0098, 77.5511, 300, 24],
    ['orion-mall', 'Orion Mall, Rajajinagar', 'mall', 13.011, 77.555, 300, 24],
    ['brigade-road', 'Brigade Road & MG Road', 'market', 12.9719, 77.607, 260, 22],
    ['indiranagar-100ft', 'Indiranagar 100 Feet Road', 'market', 12.9719, 77.6412, 240, 18],
    ['majestic', 'Majestic (KSR Station)', 'station', 12.9767, 77.5713, 600, 26],
  ],
  hyderabad: [
    ['charminar', 'Charminar', 'monument', 17.3616, 78.4747, 360, 30],
    ['golconda-fort', 'Golconda Fort', 'monument', 17.3833, 78.4011, 300, 22],
    ['necklace-road', 'Hussain Sagar & Necklace Road', 'park', 17.4239, 78.4738, 300, 22],
    ['birla-mandir', 'Birla Mandir', 'temple', 17.4062, 78.4691, 260, 20],
    ['salar-jung-museum', 'Salar Jung Museum', 'museum', 17.3713, 78.4804, 240, 16],
    ['laad-bazaar', 'Laad Bazaar', 'market', 17.3612, 78.4728, 240, 18],
    ['inorbit-hyderabad', 'Inorbit Mall, Madhapur', 'mall', 17.4344, 78.3866, 300, 24],
  ],
  chennai: [
    ['marina-beach', 'Marina Beach', 'beach', 13.05, 80.2824, 400, 34],
    ['elliots-beach', "Elliot's Beach, Besant Nagar", 'beach', 13.0, 80.272, 260, 20],
    ['kapaleeshwarar', 'Kapaleeshwarar Temple', 'temple', 13.0339, 80.2696, 280, 22],
    ['t-nagar', 'T. Nagar (Ranganathan Street)', 'market', 13.0418, 80.2341, 300, 26],
    ['express-avenue', 'Express Avenue', 'mall', 13.0587, 80.2642, 300, 24],
    ['phoenix-chennai', 'Phoenix Marketcity, Velachery', 'mall', 12.9915, 80.217, 300, 22],
    ['fort-st-george', 'Fort St. George Museum', 'museum', 13.0797, 80.2875, 200, 12],
    ['chennai-central', 'Chennai Central', 'station', 13.0827, 80.2757, 600, 26],
  ],
};

/** Destinations by city. Sea faces use the "beach" kind: same rhythm, same exposure to rain. */
const SEEDS: Record<string, readonly PlaceSeed[]> = {
  mumbai: [
    {
      id: 'juhu-beach',
      name: 'Juhu Beach',
      kind: 'beach',
      lat: 19.0988,
      lng: 72.8267,
      appCapacity: 295,
      typicalPlansPeak: 40,
    },
    {
      id: 'marine-drive',
      name: 'Marine Drive',
      kind: 'beach',
      lat: 18.944,
      lng: 72.8231,
      appCapacity: 360,
      typicalPlansPeak: 36,
    },
    {
      id: 'bandstand',
      name: 'Bandstand, Bandra',
      kind: 'beach',
      lat: 19.0465,
      lng: 72.8197,
      appCapacity: 220,
      typicalPlansPeak: 24,
    },
    {
      id: 'phoenix-palladium',
      name: 'Phoenix Palladium, Lower Parel',
      kind: 'mall',
      lat: 18.9945,
      lng: 72.825,
      appCapacity: 300,
      typicalPlansPeak: 30,
    },
    {
      id: 'r-city-ghatkopar',
      name: 'R City Mall, Ghatkopar',
      kind: 'mall',
      lat: 19.0997,
      lng: 72.9164,
      appCapacity: 300,
      typicalPlansPeak: 28,
    },
    {
      id: 'siddhivinayak',
      name: 'Siddhivinayak Temple',
      kind: 'temple',
      lat: 19.0169,
      lng: 72.8302,
      appCapacity: 260,
      typicalPlansPeak: 26,
    },
    {
      id: 'crawford-market',
      name: 'Crawford Market',
      kind: 'market',
      lat: 18.9474,
      lng: 72.8344,
      appCapacity: 220,
      typicalPlansPeak: 18,
    },
    {
      id: 'sgnp',
      name: 'Sanjay Gandhi National Park',
      kind: 'park',
      lat: 19.2288,
      lng: 72.8656,
      appCapacity: 320,
      typicalPlansPeak: 22,
    },
    {
      id: 'wankhede',
      name: 'Wankhede Stadium',
      kind: 'stadium',
      lat: 18.9389,
      lng: 72.8258,
      appCapacity: 500,
      typicalPlansPeak: 20,
    },
    {
      id: 'dadar-station',
      name: 'Dadar Station',
      kind: 'station',
      lat: 19.0186,
      lng: 72.8424,
      appCapacity: 600,
      typicalPlansPeak: 30,
    },
    {
      id: 'andheri-station',
      name: 'Andheri Station',
      kind: 'station',
      lat: 19.1197,
      lng: 72.8464,
      appCapacity: 600,
      typicalPlansPeak: 30,
    },
    {
      id: 'csmt-station',
      name: 'CSMT Station',
      kind: 'station',
      lat: 18.9398,
      lng: 72.8355,
      appCapacity: 600,
      typicalPlansPeak: 28,
    },
  ],
  pune: [
    {
      id: 'dagdusheth',
      name: 'Dagdusheth Ganpati Temple',
      kind: 'temple',
      lat: 18.5164,
      lng: 73.8561,
      appCapacity: 240,
      typicalPlansPeak: 20,
    },
    {
      id: 'phoenix-pune',
      name: 'Phoenix Marketcity, Viman Nagar',
      kind: 'mall',
      lat: 18.5622,
      lng: 73.9167,
      appCapacity: 300,
      typicalPlansPeak: 24,
    },
    {
      id: 'laxmi-road',
      name: 'Laxmi Road',
      kind: 'market',
      lat: 18.5149,
      lng: 73.8525,
      appCapacity: 220,
      typicalPlansPeak: 16,
    },
  ],
  delhi: [
    {
      id: 'connaught-place',
      name: 'Connaught Place',
      kind: 'market',
      lat: 28.6315,
      lng: 77.2167,
      appCapacity: 320,
      typicalPlansPeak: 26,
    },
    {
      id: 'india-gate',
      name: 'India Gate lawns',
      kind: 'park',
      lat: 28.6129,
      lng: 77.2295,
      appCapacity: 360,
      typicalPlansPeak: 28,
    },
    {
      id: 'select-citywalk',
      name: 'Select Citywalk, Saket',
      kind: 'mall',
      lat: 28.5286,
      lng: 77.2193,
      appCapacity: 300,
      typicalPlansPeak: 24,
    },
    {
      id: 'chandni-chowk',
      name: 'Chandni Chowk',
      kind: 'market',
      lat: 28.6506,
      lng: 77.2303,
      appCapacity: 260,
      typicalPlansPeak: 20,
    },
  ],
  bengaluru: [
    {
      id: 'cubbon-park',
      name: 'Cubbon Park',
      kind: 'park',
      lat: 12.9763,
      lng: 77.5929,
      appCapacity: 300,
      typicalPlansPeak: 24,
    },
    {
      id: 'lalbagh',
      name: 'Lalbagh Botanical Garden',
      kind: 'park',
      lat: 12.9507,
      lng: 77.5848,
      appCapacity: 300,
      typicalPlansPeak: 22,
    },
    {
      id: 'phoenix-whitefield',
      name: 'Phoenix Marketcity, Whitefield',
      kind: 'mall',
      lat: 12.9975,
      lng: 77.6966,
      appCapacity: 300,
      typicalPlansPeak: 24,
    },
    {
      id: 'commercial-street',
      name: 'Commercial Street',
      kind: 'market',
      lat: 12.9822,
      lng: 77.6084,
      appCapacity: 220,
      typicalPlansPeak: 18,
    },
  ],
};

/** Ids of the hand-picked destinations above: they keep their own point, name and size. */
const known = new Set(
  [...Object.values(SEEDS).flat(), ...Object.values(MORE).flatMap((list) => rows(list))].map(
    (seed) => seed.id,
  ),
);

/** Imported places that belong to a city become destinations. */
const IMPORTED: Record<string, PlaceSeed[]> = {};
for (const p of [...GUJARAT, ...MUMBAI, ...MAHARASHTRA]) {
  if (p.cityId && !known.has(p.id)) (IMPORTED[p.cityId] ??= []).push(importedSeed(p));
}

const ALL_SEEDS: Record<string, readonly PlaceSeed[]> = Object.fromEntries(
  [...new Set([...Object.keys(SEEDS), ...Object.keys(MORE), ...Object.keys(IMPORTED)])].map(
    (cityId) => [
      cityId,
      [...(SEEDS[cityId] ?? []), ...rows(MORE[cityId] ?? []), ...(IMPORTED[cityId] ?? [])],
    ],
  ),
);

/** Gated sites whose kind (statues, gates, squares) is otherwise open all day, in half-hour slots. */
const OPEN: Record<string, SlotWindow> = { 'statue-of-unity': { from: 16, to: 36 } };

export const PLACES: readonly Place[] = Object.entries(ALL_SEEDS).flatMap(([cityId, seeds]) =>
  seeds.map(({ busyness = 1, ...seed }) => {
    const defaults = KIND_DEFAULTS[seed.kind];
    const open = OPEN[seed.id] ?? defaults.open;
    return {
      ...defaults,
      ...seed,
      ...(open ? { open } : {}),
      cityId,
      curves: scaled(defaults.curves, busyness),
    };
  }),
);

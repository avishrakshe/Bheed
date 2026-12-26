import type { Corridor, CorridorMode, Curves, PeakTag, SlotWindow, Stop } from '@bheed/core';
import { HOURS, PROFILES } from './curves';
import { GUJARAT_AREA_ROADS } from './gujaratAreas';
import { MAHARASHTRA_ROADS } from './maharashtra';

const SPEED_KMH: Record<CorridorMode, number> = { local: 33, metro: 32, bus: 16, road: 25 };
const SERVICE: Partial<Record<CorridorMode, SlotWindow>> = {
  local: HOURS.localTrains,
  metro: HOURS.metro,
  bus: HOURS.bus,
};

interface Direction {
  id: string;
  name: string;
  curves: Curves;
  peakTags: readonly PeakTag[];
}

interface LineSeed {
  cityId: string;
  mode: CorridorMode;
  appCapacity: number;
  /** Stops in the forward direction. */
  stops: readonly Stop[];
  forward: Direction;
  reverse: Direction;
}

const s = (name: string, lat: number, lng: number): Stop => ({ name, lat, lng });

/** A line runs both ways; each direction is its own corridor with its own rush hour. */
function line(seed: LineSeed): Corridor[] {
  const base = {
    cityId: seed.cityId,
    mode: seed.mode,
    appCapacity: seed.appCapacity,
    exposure: 'transit' as const,
    speedKmh: SPEED_KMH[seed.mode],
    ...(SERVICE[seed.mode] ? { service: SERVICE[seed.mode] } : {}),
  };
  return [
    { ...base, ...seed.forward, stops: seed.stops },
    { ...base, ...seed.reverse, stops: [...seed.stops].reverse() },
  ];
}

/** Roads are congestion profiles with reference points; direction does not matter for them. */
function road(cityId: string, id: string, name: string, stops: readonly Stop[]): Corridor {
  return {
    id,
    cityId,
    name,
    mode: 'road',
    stops,
    curves: PROFILES.road,
    appCapacity: 500,
    exposure: 'transit',
    peakTags: ['office_in', 'office_out'],
    speedKmh: SPEED_KMH.road,
  };
}

/**
 * Suburban ("local") stations, in travel order towards the city. Points are the stations' Wikidata
 * coordinates (Bhandup and Nahur, which Wikidata rounds, are from the map).
 */
const WESTERN_LINE = [
  s('Virar', 19.4553, 72.812),
  s('Nallasopara', 19.4182, 72.8195),
  s('Vasai Road', 19.3824, 72.8322),
  s('Naigaon', 19.3509, 72.846),
  s('Bhayandar', 19.3118, 72.853),
  s('Mira Road', 19.2803, 72.8561),
  s('Dahisar', 19.2501, 72.8593),
  s('Borivali', 19.2294, 72.857),
  s('Kandivali', 19.2046, 72.8521),
  s('Malad', 19.1871, 72.8492),
  s('Goregaon', 19.1644, 72.8494),
  s('Ram Mandir', 19.151, 72.8501),
  s('Jogeshwari', 19.1366, 72.8491),
  s('Andheri', 19.1192, 72.8469),
  s('Vile Parle', 19.0995, 72.844),
  s('Santacruz', 19.0817, 72.8414),
  s('Khar Road', 19.0692, 72.8401),
  s('Bandra', 19.0545, 72.8405),
  s('Mahim', 19.0406, 72.8469),
  s('Matunga Road', 19.0286, 72.8471),
  s('Dadar', 19.0183, 72.8432),
  s('Prabhadevi', 19.0069, 72.8354),
  s('Lower Parel', 18.9953, 72.83),
  s('Mahalaxmi', 18.9821, 72.8239),
  s('Mumbai Central', 18.9697, 72.8194),
  s('Grant Road', 18.9634, 72.8161),
  s('Charni Road', 18.9516, 72.8186),
  s('Marine Lines', 18.946, 72.8235),
  s('Churchgate', 18.9349, 72.8272),
];

const CENTRAL_LINE = [
  s('Kalyan', 19.2353, 73.1305),
  s('Thakurli', 19.2258, 73.0977),
  s('Dombivli', 19.2182, 73.0869),
  s('Diva', 19.189, 73.0433),
  s('Mumbra', 19.1902, 73.0233),
  s('Kalwa', 19.196, 72.9977),
  s('Thane', 19.1858, 72.9754),
  s('Mulund', 19.1724, 72.9569),
  s('Nahur', 19.1543, 72.9465),
  s('Bhandup', 19.1441, 72.9378),
  s('Kanjurmarg', 19.1282, 72.928),
  s('Vikhroli', 19.112, 72.9283),
  s('Ghatkopar', 19.086, 72.9086),
  s('Vidyavihar', 19.0793, 72.8972),
  s('Kurla', 19.0652, 72.8794),
  s('Sion', 19.0472, 72.8636),
  s('Matunga', 19.0277, 72.8503),
  s('Dadar', 19.0183, 72.8432),
  s('Parel', 19.0092, 72.8376),
  s('Byculla', 18.9769, 72.8332),
  s('Masjid', 18.9519, 72.8382),
  s('CSMT', 18.9399, 72.8354),
];

/** Trans-Harbour line: Thane across the creek to the Navi Mumbai business belt and on to Panvel. */
const TRANS_HARBOUR_LINE = [
  s('Thane', 19.1858, 72.9754),
  s('Airoli', 19.1586, 72.9994),
  s('Rabale', 19.1367, 73.0028),
  s('Ghansoli', 19.1164, 73.007),
  s('Kopar Khairane', 19.1033, 73.0113),
  s('Turbhe', 19.0761, 73.0178),
  s('Juinagar', 19.056, 73.0178),
  s('Nerul', 19.0336, 73.0181),
  s('Seawoods', 19.022, 73.019),
  s('CBD Belapur', 19.0188, 73.0388),
  s('Kharghar', 19.0258, 73.0592),
  s('Khandeshwar', 19.0078, 73.0951),
  s('Panvel', 18.9909, 73.1218),
];

/** Metro Line 7 (Red), along the Western Express Highway; Gundavali meets Line 1. */
const METRO_LINE_7 = [
  s('Dahisar East', 19.2511, 72.867),
  s('Ovaripada', 19.2435, 72.8642),
  s('Rashtriya Udyan', 19.2347, 72.8631),
  s('Devipada', 19.2243, 72.8642),
  s('Magathane', 19.2172, 72.8667),
  s('Poisar', 19.2039, 72.8634),
  s('Akurli', 19.1983, 72.8607),
  s('Kurar', 19.1873, 72.8585),
  s('Dindoshi', 19.1798, 72.8582),
  s('Aarey', 19.1694, 72.8587),
  s('Goregaon East', 19.1527, 72.8565),
  s('Jogeshwari East', 19.143, 72.8551),
  s('Mogra', 19.1288, 72.8554),
  s('Gundavali', 19.115, 72.8552),
];

const METRO_LINE_1 = [
  s('Versova', 19.131, 72.8197),
  s('D N Nagar', 19.1277, 72.8317),
  s('Azad Nagar', 19.129, 72.84),
  s('Andheri', 19.1206, 72.8481),
  s('Western Express Highway', 19.1157, 72.855),
  s('Marol Naka', 19.108, 72.879),
  s('Saki Naka', 19.1036, 72.887),
  s('Ghatkopar', 19.0865, 72.9085),
];

/** Metro Line 3 (Aqua), underground from SEEPZ to Cuffe Parade. */
const METRO_LINE_3 = [
  s('SEEPZ', 19.1268, 72.8744),
  s('MIDC Andheri', 19.118, 72.871),
  s('Marol Naka (Aqua)', 19.1083, 72.8794),
  s('Airport T2', 19.099, 72.8746),
  s('Airport T1', 19.0947, 72.8535),
  s('Santacruz Metro', 19.0838, 72.8524),
  s('Vidyanagari', 19.0745, 72.8574),
  s('BKC', 19.0657, 72.8641),
  s('Dharavi', 19.0464, 72.8558),
  s('Shitaladevi', 19.0386, 72.8419),
  s('Dadar Metro', 19.0213, 72.8418),
  s('Siddhivinayak Metro', 19.0164, 72.8316),
  s('Worli Metro', 19.0079, 72.817),
  s('Science Museum', 18.989, 72.819),
  s('Mahalaxmi Metro', 18.9825, 72.824),
  s('Mumbai Central Metro', 18.9705, 72.8195),
  s('Grant Road Metro', 18.9628, 72.816),
  s('Girgaon', 18.9555, 72.818),
  s('Kalbadevi', 18.9485, 72.829),
  s('CSMT Metro', 18.9415, 72.8345),
  s('Hutatma Chowk', 18.933, 72.832),
  s('Churchgate Metro', 18.933, 72.826),
  s('Vidhan Bhavan', 18.9265, 72.824),
  s('Cuffe Parade', 18.9155, 72.8205),
];

/** Metro Line 2A (Yellow), along Link Road. */
const METRO_LINE_2A = [
  s('Dahisar East', 19.253, 72.86),
  s('Eksar', 19.229, 72.847),
  s('Mahavir Nagar', 19.205, 72.835),
  s('Malad West', 19.187, 72.837),
  s('Bangur Nagar', 19.165, 72.837),
  s('Lower Oshiwara', 19.146, 72.834),
  s('Andheri West (D N Nagar)', 19.1277, 72.8317),
];

const HARBOUR_LINE = [
  s('Panvel', 18.9909, 73.1218),
  s('Khandeshwar', 19.0078, 73.0951),
  s('Kharghar', 19.0258, 73.0592),
  s('CBD Belapur', 19.0188, 73.0388),
  s('Seawoods', 19.022, 73.019),
  s('Nerul', 19.0336, 73.0181),
  s('Juinagar', 19.056, 73.0178),
  s('Vashi', 19.0632, 72.9988),
  s('Mankhurd', 19.0481, 72.9317),
  s('Govandi', 19.055, 72.9156),
  s('Chembur', 19.0631, 72.9006),
  s('Tilak Nagar', 19.0658, 72.8899),
  s('Kurla', 19.0652, 72.8794),
  s('Wadala Road', 19.016, 72.8588),
  s('Sandhurst Road', 18.9608, 72.8395),
  s('CSMT', 18.9399, 72.8354),
];

/** Buses towards a leisure spot fill up with the evening crowd. */
const leisure = (id: string, name: string): Direction => ({
  id,
  name,
  curves: PROFILES.busLeisure,
  peakTags: ['office_out'],
});

export const CORRIDORS: readonly Corridor[] = [
  ...line({
    cityId: 'mumbai',
    mode: 'local',
    appCapacity: 600,
    stops: WESTERN_LINE,
    forward: {
      id: 'wr-south',
      name: 'Western line: Virar → Churchgate',
      curves: PROFILES.transitInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'wr-north',
      name: 'Western line: Churchgate → Virar',
      curves: PROFILES.transitOutbound,
      peakTags: ['office_out'],
    },
  }),
  ...line({
    cityId: 'mumbai',
    mode: 'local',
    appCapacity: 600,
    stops: CENTRAL_LINE,
    forward: {
      id: 'cr-south',
      name: 'Central line: Kalyan → CSMT',
      curves: PROFILES.transitInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'cr-north',
      name: 'Central line: CSMT → Kalyan',
      curves: PROFILES.transitOutbound,
      peakTags: ['office_out'],
    },
  }),
  ...line({
    cityId: 'mumbai',
    mode: 'metro',
    appCapacity: 400,
    stops: METRO_LINE_1,
    forward: {
      id: 'metro1-east',
      name: 'Metro Line 1: Versova → Ghatkopar',
      curves: PROFILES.metroInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'metro1-west',
      name: 'Metro Line 1: Ghatkopar → Versova',
      curves: PROFILES.metroOutbound,
      peakTags: ['office_out'],
    },
  }),
  ...line({
    cityId: 'mumbai',
    mode: 'local',
    appCapacity: 600,
    stops: HARBOUR_LINE,
    forward: {
      id: 'hr-south',
      name: 'Harbour line: Panvel → CSMT',
      curves: PROFILES.transitInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'hr-north',
      name: 'Harbour line: CSMT → Panvel',
      curves: PROFILES.transitOutbound,
      peakTags: ['office_out'],
    },
  }),
  ...line({
    cityId: 'mumbai',
    mode: 'metro',
    appCapacity: 450,
    stops: METRO_LINE_3,
    forward: {
      id: 'metro3-south',
      name: 'Metro Line 3 (Aqua): SEEPZ → Cuffe Parade',
      curves: PROFILES.metroInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'metro3-north',
      name: 'Metro Line 3 (Aqua): Cuffe Parade → SEEPZ',
      curves: PROFILES.metroOutbound,
      peakTags: ['office_out'],
    },
  }),
  ...line({
    cityId: 'mumbai',
    mode: 'local',
    appCapacity: 550,
    stops: TRANS_HARBOUR_LINE,
    // Mornings run out of Thane to the Airoli–Ghansoli–Turbhe offices; evenings come back.
    forward: {
      id: 'thr-panvel',
      name: 'Trans-Harbour line: Thane → Panvel',
      curves: PROFILES.transitInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'thr-thane',
      name: 'Trans-Harbour line: Panvel → Thane',
      curves: PROFILES.transitOutbound,
      peakTags: ['office_out'],
    },
  }),
  ...line({
    cityId: 'mumbai',
    mode: 'metro',
    appCapacity: 380,
    stops: METRO_LINE_7,
    forward: {
      id: 'metro7-south',
      name: 'Metro Line 7 (Red): Dahisar East → Gundavali',
      curves: PROFILES.metroInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'metro7-north',
      name: 'Metro Line 7 (Red): Gundavali → Dahisar East',
      curves: PROFILES.metroOutbound,
      peakTags: ['office_out'],
    },
  }),
  // BEST buses to Powai and IIT Bombay: from the nearest local station, and from Andheri.
  ...line({
    cityId: 'mumbai',
    mode: 'bus',
    appCapacity: 120,
    stops: [
      s('Kanjurmarg Stn (W)', 19.1285, 72.9262),
      s('IIT Main Gate', 19.1257, 72.9168),
      s('Hiranandani, Powai', 19.119, 72.9118),
    ],
    forward: {
      id: 'best-kanjur-powai',
      name: 'BEST bus: Kanjurmarg Stn → IIT Bombay → Hiranandani',
      curves: PROFILES.metroInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'best-powai-kanjur',
      name: 'BEST bus: Hiranandani → IIT Bombay → Kanjurmarg Stn',
      curves: PROFILES.metroOutbound,
      peakTags: ['office_out'],
    },
  }),
  ...line({
    cityId: 'mumbai',
    mode: 'bus',
    appCapacity: 120,
    stops: [
      s('Andheri Stn (E)', 19.1192, 72.849),
      s('Saki Naka', 19.1036, 72.887),
      s('Chandivali', 19.111, 72.899),
      s('Hiranandani, Powai', 19.119, 72.9118),
      s('IIT Main Gate', 19.1257, 72.9168),
    ],
    forward: {
      id: 'best-andheri-powai',
      name: 'BEST bus: Andheri Stn (E) → Saki Naka → Powai → IIT Bombay',
      curves: PROFILES.metroInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'best-powai-andheri',
      name: 'BEST bus: IIT Bombay → Powai → Saki Naka → Andheri Stn (E)',
      curves: PROFILES.metroOutbound,
      peakTags: ['office_out'],
    },
  }),
  ...line({
    cityId: 'mumbai',
    mode: 'metro',
    appCapacity: 350,
    stops: METRO_LINE_2A,
    forward: {
      id: 'metro2a-south',
      name: 'Metro Line 2A: Dahisar → Andheri West',
      curves: PROFILES.metroInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'metro2a-north',
      name: 'Metro Line 2A: Andheri West → Dahisar',
      curves: PROFILES.metroOutbound,
      peakTags: ['office_out'],
    },
  }),
  ...line({
    cityId: 'mumbai',
    mode: 'bus',
    appCapacity: 120,
    stops: [
      s('Andheri Stn (W)', 19.119, 72.845),
      s('JVPD Circle', 19.107, 72.836),
      s('Juhu Beach', 19.099, 72.8275),
    ],
    forward: leisure('best-andheri-juhu', 'BEST bus: Andheri Stn (W) → Juhu Beach'),
    reverse: {
      id: 'best-juhu-andheri',
      name: 'BEST bus: Juhu Beach → Andheri Stn (W)',
      curves: PROFILES.busReturn,
      peakTags: [],
    },
  }),
  ...line({
    cityId: 'mumbai',
    mode: 'bus',
    appCapacity: 120,
    stops: [
      s('Dadar (W)', 19.0186, 72.8424),
      s('Mahim', 19.04, 72.841),
      s('Bandra Stn (W)', 19.054, 72.84),
      s('Khar', 19.07, 72.836),
      s('Santacruz Stn (W)', 19.081, 72.839),
      s('Juhu Garden', 19.093, 72.83),
      s('Juhu Beach', 19.099, 72.8275),
    ],
    forward: leisure('best-dadar-juhu', 'BEST bus: Dadar → Juhu Beach via Bandra'),
    reverse: {
      id: 'best-juhu-dadar',
      name: 'BEST bus: Juhu Beach → Dadar via Bandra',
      curves: PROFILES.busReturn,
      peakTags: [],
    },
  }),
  ...line({
    cityId: 'mumbai',
    mode: 'bus',
    appCapacity: 120,
    stops: [
      s('Bandra Stn (W)', 19.054, 72.84),
      s('Hill Road', 19.056, 72.832),
      s('Bandstand', 19.046, 72.82),
    ],
    forward: {
      id: 'best-bandra-bandstand',
      name: 'BEST bus: Bandra Stn (W) → Bandstand',
      curves: PROFILES.busLeisure,
      peakTags: ['office_out'],
    },
    reverse: {
      id: 'best-bandstand-bandra',
      name: 'BEST bus: Bandstand → Bandra Stn (W)',
      curves: PROFILES.busReturn,
      peakTags: [],
    },
  }),
  ...line({
    cityId: 'mumbai',
    mode: 'bus',
    appCapacity: 120,
    stops: [
      s('CSMT', 18.94, 72.835),
      s('Churchgate', 18.934, 72.827),
      s('Marine Drive', 18.944, 72.823),
      s('Girgaum Chowpatty', 18.954, 72.8135),
    ],
    forward: {
      id: 'best-csmt-chowpatty',
      name: 'BEST bus: CSMT → Marine Drive → Chowpatty',
      curves: PROFILES.busLeisure,
      peakTags: ['office_out'],
    },
    reverse: {
      id: 'best-chowpatty-csmt',
      name: 'BEST bus: Chowpatty → Marine Drive → CSMT',
      curves: PROFILES.busReturn,
      peakTags: ['office_out'],
    },
  }),
  ...line({
    cityId: 'mumbai',
    mode: 'bus',
    appCapacity: 120,
    stops: [
      s('Dadar (W)', 19.0186, 72.8424),
      s('Siddhivinayak', 19.017, 72.8305),
      s('Prabhadevi', 19.015, 72.829),
      s('Worli Naka', 19.0, 72.818),
      s('Lower Parel', 18.995, 72.826),
    ],
    forward: {
      id: 'best-dadar-worli',
      name: 'BEST bus: Dadar → Prabhadevi → Lower Parel',
      curves: PROFILES.busLeisure,
      peakTags: ['office_out'],
    },
    reverse: {
      id: 'best-worli-dadar',
      name: 'BEST bus: Lower Parel → Prabhadevi → Dadar',
      curves: PROFILES.busReturn,
      peakTags: ['office_out'],
    },
  }),
  road('mumbai', 'road-weh', 'Western Express Highway', [
    s('Kalanagar', 19.059, 72.849),
    s('Vile Parle', 19.099, 72.853),
    s('Andheri', 19.116, 72.855),
    s('Goregaon', 19.164, 72.859),
    s('Borivali', 19.229, 72.864),
  ]),
  road('mumbai', 'road-sv', 'SV Road', [
    s('Bandra', 19.056, 72.837),
    s('Santacruz', 19.081, 72.839),
    s('Vile Parle', 19.1, 72.842),
    s('Andheri', 19.12, 72.845),
  ]),
  road('mumbai', 'road-juhu-tara', 'Juhu Tara Road', [
    s('Juhu Koliwada', 19.082, 72.83),
    s('Juhu Beach', 19.099, 72.827),
    s('JVPD', 19.109, 72.827),
  ]),
  road('mumbai', 'road-eeh', 'Eastern Express Highway', [
    s('Sion', 19.04, 72.864),
    s('Ghatkopar', 19.086, 72.916),
    s('Vikhroli', 19.11, 72.931),
    s('Thane', 19.19, 72.97),
  ]),
  road('mumbai', 'road-south', 'Marine Drive & South Mumbai', [
    s('Churchgate', 18.933, 72.824),
    s('Marine Drive', 18.944, 72.823),
    s('Mumbai Central', 18.97, 72.819),
    s('Worli', 19.01, 72.817),
  ]),
  road('mumbai', 'road-sealink', 'Bandra–Worli Sea Link', [
    s('Worli', 19.017, 72.817),
    s('Bandra', 19.042, 72.819),
  ]),
  road('mumbai', 'road-lbs', 'LBS Marg', [
    s('Kurla', 19.07, 72.88),
    s('Ghatkopar', 19.09, 72.91),
    s('Powai', 19.12, 72.92),
    s('Mulund', 19.17, 72.95),
  ]),
  road('mumbai', 'road-link', 'Link Road', [
    s('Bandra', 19.063, 72.834),
    s('Andheri West', 19.135, 72.827),
    s('Malad West', 19.185, 72.834),
    s('Borivali West', 19.23, 72.85),
  ]),
  road('mumbai', 'road-bkc', 'BKC & Kalina', [
    s('Kalanagar', 19.058, 72.85),
    s('BKC', 19.065, 72.866),
    s('Kalina', 19.075, 72.862),
  ]),
  road('mumbai', 'road-navi-mumbai', 'Sion–Panvel Highway', [
    s('Chembur', 19.062, 72.9),
    s('Vashi', 19.07, 73.0),
    s('Panvel', 18.99, 73.11),
  ]),
  road('mumbai', 'road-jvlr', 'JVLR: Jogeshwari–Powai–Vikhroli Link Road', [
    s('Jogeshwari (WEH)', 19.1385, 72.857),
    s('SEEPZ', 19.1268, 72.8744),
    s('IIT Bombay', 19.1257, 72.9168),
    s('Kanjurmarg', 19.129, 72.933),
  ]),
  road('mumbai', 'road-ghodbunder', 'Ghodbunder Road, Thane', [
    s('Kapurbawdi', 19.2153, 72.9781),
    s('Manpada', 19.235, 72.973),
    s('Kasarvadavali', 19.265, 72.966),
  ]),
  road('mumbai', 'road-thane-belapur', 'Thane–Belapur Road', [
    s('Airoli', 19.156, 72.999),
    s('Ghansoli', 19.118, 73.004),
    s('Turbhe', 19.075, 73.02),
    s('CBD Belapur', 19.02, 73.038),
  ]),
  road('mumbai', 'road-palm-beach', 'Palm Beach Road, Navi Mumbai', [
    s('Vashi', 19.07, 73.002),
    s('Nerul', 19.033, 73.022),
    s('CBD Belapur', 19.018, 73.038),
  ]),
  road('mumbai', 'road-north', 'Western Express Highway to Mira Road', [
    s('Dahisar Check Naka', 19.26, 72.866),
    s('Mira Road', 19.28, 72.87),
    s('Ghodbunder', 19.296, 72.888),
  ]),
  ...[...GUJARAT_AREA_ROADS, ...MAHARASHTRA_ROADS].map((r) =>
    road(r.cityId, r.id, r.name, r.stops),
  ),
  road('pune', 'road-pune-university', 'Ganeshkhind / University Road', [
    s('Shivajinagar', 18.531, 73.847),
    s('University Circle', 18.553, 73.826),
    s('Aundh', 18.559, 73.807),
  ]),
  road('pune', 'road-pune-nagar', 'Nagar Road', [
    s('Bund Garden', 18.537, 73.88),
    s('Yerawada', 18.553, 73.894),
    s('Viman Nagar', 18.562, 73.914),
  ]),
  road('pune', 'road-pune-central', 'Bajirao & Laxmi Road', [
    s('Swargate', 18.501, 73.858),
    s('Mandai', 18.512, 73.856),
    s('Shaniwar Wada', 18.519, 73.855),
  ]),
  road('delhi', 'road-delhi-ring', 'Ring Road', [
    s('AIIMS', 28.568, 77.209),
    s('Lajpat Nagar', 28.571, 77.243),
    s('ITO', 28.629, 77.241),
    s('Kashmere Gate', 28.667, 77.228),
  ]),
  road('delhi', 'road-delhi-central', 'Connaught Place & Rajpath', [
    s('Connaught Place', 28.632, 77.219),
    s('India Gate', 28.613, 77.229),
    s('Chandni Chowk', 28.65, 77.23),
  ]),
  road('delhi', 'road-delhi-south', 'Aurobindo Marg', [
    s('AIIMS', 28.568, 77.209),
    s('Hauz Khas', 28.549, 77.206),
    s('Saket', 28.527, 77.217),
  ]),
  road('bengaluru', 'road-blr-orr', 'Outer Ring Road', [
    s('Silk Board', 12.917, 77.623),
    s('Marathahalli', 12.956, 77.701),
    s('KR Puram', 13.0, 77.678),
  ]),
  road('bengaluru', 'road-blr-central', 'MG Road & Central Bengaluru', [
    s('MG Road', 12.975, 77.606),
    s('Cubbon Park', 12.976, 77.593),
    s('Lalbagh', 12.951, 77.585),
    s('Commercial Street', 12.982, 77.608),
  ]),
  road('bengaluru', 'road-blr-whitefield', 'Old Airport & Whitefield Road', [
    s('Domlur', 12.961, 77.638),
    s('Marathahalli', 12.956, 77.701),
    s('Whitefield', 12.997, 77.697),
  ]),
  road('bengaluru', 'road-blr-west', 'Rajajinagar & Majestic', [
    s('Majestic', 12.977, 77.571),
    s('Malleswaram', 13.003, 77.57),
    s('Rajajinagar', 13.0, 77.553),
  ]),
  road('hyderabad', 'road-hyd-old-city', 'Abids, Koti & Charminar', [
    s('Abids', 17.392, 78.476),
    s('Koti', 17.385, 78.484),
    s('Charminar', 17.3616, 78.4747),
  ]),
  road('hyderabad', 'road-hyd-west', 'Banjara Hills to HITEC City', [
    s('Mehdipatnam', 17.395, 78.44),
    s('Banjara Hills', 17.415, 78.44),
    s('Jubilee Hills', 17.43, 78.41),
    s('HITEC City', 17.4475, 78.376),
  ]),
  road('hyderabad', 'road-hyd-tank-bund', 'Tank Bund & Necklace Road', [
    s('Secretariat', 17.406, 78.468),
    s('Tank Bund', 17.42, 78.478),
    s('Secunderabad', 17.44, 78.498),
  ]),
  road('chennai', 'road-chn-anna-salai', 'Anna Salai (Mount Road)', [
    s('Guindy', 13.0067, 80.2206),
    s('Saidapet', 13.0213, 80.2231),
    s('Teynampet', 13.0405, 80.2503),
    s('Gemini', 13.0569, 80.2513),
    s('Chennai Central', 13.0827, 80.2757),
  ]),
  road('chennai', 'road-chn-beach', 'Marina & Besant Nagar', [
    s('Marina', 13.05, 80.282),
    s('Mylapore', 13.033, 80.268),
    s('Adyar', 13.006, 80.257),
    s('Besant Nagar', 13.0, 80.271),
  ]),
  road('chennai', 'road-chn-velachery', 'Velachery & T. Nagar', [
    s('T. Nagar', 13.041, 80.234),
    s('Guindy', 13.007, 80.22),
    s('Velachery', 12.98, 80.218),
  ]),
  road('pune', 'road-pune-solapur', 'Solapur Road & Hadapsar', [
    s('Pune Station', 18.529, 73.874),
    s('Magarpatta', 18.515, 73.926),
    s('Hadapsar', 18.508, 73.937),
  ]),
  road('delhi', 'road-delhi-east', 'Mathura Road & NH-24', [
    s('ITO', 28.629, 77.241),
    s('Akshardham', 28.613, 77.277),
    s('Lajpat Nagar', 28.571, 77.243),
  ]),
  road('delhi', 'road-delhi-mehrauli', 'Mehrauli & Qutub', [
    s('Saket', 28.527, 77.217),
    s('Qutub Minar', 28.524, 77.186),
    s('Vasant Kunj', 28.52, 77.158),
  ]),
  ...GUJARAT_CORRIDORS(),
];

/**
 * Gujarat. Ahmedabad Metro stops and their order are from OpenStreetMap (route relations 8312433,
 * 8312443, 18391195). Vadodara's city buses are modelled as three corridors from the Central Bus
 * Station along the main roads they run on; roads are congestion profiles with reference points.
 */
function GUJARAT_CORRIDORS(): Corridor[] {
  const metro = (seed: Omit<LineSeed, 'cityId' | 'mode' | 'appCapacity'>): Corridor[] =>
    line({ cityId: 'ahmedabad', mode: 'metro', appCapacity: 380, ...seed }).map((c) => ({
      ...c,
      service: HOURS.ahmedabadMetro,
    }));
  const bus = (seed: Omit<LineSeed, 'cityId' | 'mode' | 'appCapacity'>): Corridor[] =>
    line({ cityId: 'vadodara', mode: 'bus', appCapacity: 160, ...seed });
  const STATION = s('Vadodara Central Bus Station', 22.3135, 73.1814);
  return [
    ...metro({
      stops: [
        s('Vastral Gam', 22.99721, 72.66749),
        s('Nirant Cross Roads', 22.99998, 72.65855),
        s('Vastral', 23.00354, 72.64772),
        s('Rabari Colony', 23.00545, 72.63563),
        s('Amraiwadi', 23.00789, 72.6284),
        s('Apparel Park', 23.0107, 72.61824),
        s('Kankaria East', 23.01546, 72.60706),
        s('Kalupur Railway Station', 23.0247, 72.60321),
        s('Gheekanta', 23.0288, 72.5868),
        s('Shahpur', 23.03925, 72.58103),
        s('Old High Court', 23.0376, 72.56706),
        s('Stadium', 23.03989, 72.56164),
        s('Commerce Six Roads', 23.04072, 72.55309),
        s('Gujarat University', 23.04489, 72.54353),
        s('Gurukul Road', 23.04593, 72.53488),
        s('Doordarshan Kendra', 23.04818, 72.52451),
        s('Thaltej', 23.04978, 72.51601),
        s('Thaltej Gam', 23.05023, 72.50701),
      ],
      forward: {
        id: 'amd-blue-west',
        name: 'Metro Blue Line: Vastral Gam → Thaltej Gam',
        curves: PROFILES.metroInbound,
        peakTags: ['office_in'],
      },
      reverse: {
        id: 'amd-blue-east',
        name: 'Metro Blue Line: Thaltej Gam → Vastral Gam',
        curves: PROFILES.metroOutbound,
        peakTags: ['office_out'],
      },
    }),
    ...metro({
      stops: [
        s('APMC', 22.9978, 72.5371),
        s('Jivraj Park', 23.00553, 72.53347),
        s('Rajiv Nagar', 23.00977, 72.53676),
        s('Shreyas', 23.01365, 72.54924),
        s('Paldi', 23.01855, 72.56233),
        s('Gandhigram', 23.02718, 72.56882),
        s('Old High Court', 23.0376, 72.56706),
        s('Usmanpura', 23.04591, 72.56493),
        s('Vijay Nagar', 23.05643, 72.56225),
        s('Vadaj', 23.0677, 72.56589),
        s('Ranip', 23.06772, 72.57415),
        s('AEC', 23.07512, 72.59327),
        s('Sabarmati', 23.08562, 72.59218),
        s('Motera Stadium', 23.09679, 72.59667),
      ],
      forward: {
        id: 'amd-red-north',
        name: 'Metro Red Line: APMC → Motera Stadium',
        curves: PROFILES.metroInbound,
        peakTags: ['office_in'],
      },
      reverse: {
        id: 'amd-red-south',
        name: 'Metro Red Line: Motera Stadium → APMC',
        curves: PROFILES.metroOutbound,
        peakTags: ['office_out'],
      },
    }),
    ...metro({
      stops: [
        s('Motera Stadium', 23.09679, 72.59667),
        s('Koteshwar Road', 23.10312, 72.60211),
        s('Vishwakarma College', 23.11421, 72.60838),
        s('Tapovan Circle', 23.12014, 72.61578),
        s('Narmada Canal', 23.12515, 72.62209),
        s('Koba Circle', 23.13226, 72.63103),
        s('Juna Koba', 23.142, 72.63858),
        s('Koba Gam', 23.14762, 72.64388),
        s('GNLU', 23.15448, 72.64745),
        s('Raysan', 23.16639, 72.64831),
        s('Randesan', 23.17908, 72.64726),
        s('Dholakuva Circle', 23.18593, 72.64331),
        s('Infocity', 23.19226, 72.63969),
        s('Sector-1', 23.20491, 72.64312),
        s('Sector-10A', 23.21149, 72.6502),
        s('Sachivalaya', 23.21507, 72.65873),
        s('Akshardham', 23.22368, 72.66417),
        s('Juna Sachivalaya', 23.22891, 72.65941),
        s('Sector-16', 23.23387, 72.65016),
        s('Sector-24', 23.2385, 72.64147),
        s('Mahatma Mandir', 23.23393, 72.63389),
      ],
      forward: {
        id: 'amd-yellow-north',
        name: 'Metro Yellow Line: Motera Stadium → Mahatma Mandir',
        curves: PROFILES.metroOutbound,
        peakTags: ['office_out'],
      },
      reverse: {
        id: 'amd-yellow-south',
        name: 'Metro Yellow Line: Mahatma Mandir → Motera Stadium',
        curves: PROFILES.metroInbound,
        peakTags: ['office_in'],
      },
    }),
    ...bus({
      stops: [
        STATION,
        s('Kala Ghoda', 22.3082, 73.1862),
        s('Raopura', 22.3006, 73.1995),
        s('Nyay Mandir', 22.2995, 73.2061),
        s('Mandvi', 22.3002, 73.2107),
        s('Panigate', 22.3008, 73.2188),
        s('Waghodia Road', 22.3012, 73.2421),
      ],
      forward: {
        id: 'vdr-bus-east',
        name: 'City bus: Central Bus Station → Mandvi → Waghodia Road',
        curves: PROFILES.busReturn,
        peakTags: ['office_out'],
      },
      reverse: {
        id: 'vdr-bus-east-return',
        name: 'City bus: Waghodia Road → Mandvi → Central Bus Station',
        curves: PROFILES.busLeisure,
        peakTags: ['office_in'],
      },
    }),
    ...bus({
      stops: [
        STATION,
        s('Alkapuri', 22.3105, 73.17),
        s('Akota', 22.2951, 73.1686),
        s('Dandia Bazar', 22.2964, 73.1905),
        s('Manjalpur', 22.269, 73.195),
        s('Makarpura', 22.2412, 73.1949),
      ],
      forward: {
        id: 'vdr-bus-south',
        name: 'City bus: Central Bus Station → Akota → Makarpura',
        curves: PROFILES.busReturn,
        peakTags: ['office_out'],
      },
      reverse: {
        id: 'vdr-bus-south-return',
        name: 'City bus: Makarpura → Akota → Central Bus Station',
        curves: PROFILES.busLeisure,
        peakTags: ['office_in'],
      },
    }),
    ...bus({
      stops: [
        STATION,
        s('Fatehgunj', 22.324, 73.187),
        s('Sama', 22.339, 73.195),
        s('Harni', 22.34, 73.217),
      ],
      forward: {
        id: 'vdr-bus-north',
        name: 'City bus: Central Bus Station → Fatehgunj → Harni',
        curves: PROFILES.busReturn,
        peakTags: ['office_out'],
      },
      reverse: {
        id: 'vdr-bus-north-return',
        name: 'City bus: Harni → Fatehgunj → Central Bus Station',
        curves: PROFILES.busLeisure,
        peakTags: ['office_in'],
      },
    }),
    road('vadodara', 'road-vdr-central', 'RC Dutt Road & the old city', [
      s('Alkapuri', 22.3105, 73.17),
      s('Kala Ghoda', 22.3082, 73.1862),
      s('Mandvi', 22.3002, 73.2107),
    ]),
    road('vadodara', 'road-vdr-west', 'Old Padra Road & Gotri', [
      s('Akota', 22.2951, 73.1686),
      s('Gotri', 22.312, 73.137),
    ]),
    road('vadodara', 'road-vdr-east', 'Waghodia & Ajwa Road', [
      s('Mandvi', 22.3002, 73.2107),
      s('Waghodia Road', 22.3012, 73.2421),
      s('Ajwa Road', 22.322, 73.262),
    ]),
    road('vadodara', 'road-vdr-halol', 'Halol Highway to Pavagadh', [
      s('Golden Chokdi', 22.331, 73.249),
      s('Halol', 22.503, 73.47),
      s('Champaner', 22.486, 73.537),
    ]),
    road('ahmedabad', 'road-amd-ashram', 'Ashram Road & Ellis Bridge', [
      s('Income Tax', 23.039, 72.566),
      s('Ellis Bridge', 23.0222, 72.5753),
      s('Paldi', 23.0185, 72.5623),
    ]),
    road('ahmedabad', 'road-amd-sg', 'SG Highway', [
      s('Thaltej', 23.0498, 72.516),
      s('Iscon Cross Roads', 23.0258, 72.507),
      s('Sarkhej', 22.992, 72.5046),
    ]),
    road('ahmedabad', 'road-amd-old-city', 'Relief Road & the walled city', [
      s('Lal Darwaja', 23.0236, 72.5811),
      s('Manek Chowk', 23.0236, 72.5886),
      s('Kalupur', 23.0257, 72.6017),
    ]),
    road('ahmedabad', 'road-amd-gandhinagar', 'Gandhinagar Highway', [
      s('Adalaj', 23.1671, 72.5801),
      s('Mahatma Mandir', 23.2339, 72.6339),
      s('Akshardham', 23.2292, 72.6742),
    ]),
    road('surat', 'road-surat-ring', 'Ring Road & Chowk Bazaar', [
      s('Surat Station', 21.2066, 72.8408),
      s('Chowk Bazaar', 21.1959, 72.8193),
      s('Athwa', 21.1782, 72.8057),
    ]),
    road('surat', 'road-surat-dumas', 'Dumas Road', [
      s('Piplod', 21.155, 72.774),
      s('Dumas', 21.0792, 72.7153),
    ]),
    road('rajkot', 'road-rajkot-central', 'Jubilee & Kalavad Road', [
      s('Rajkot Junction', 22.3122, 70.8034),
      s('Jubilee Garden', 22.3004, 70.8019),
      s('Kalavad Road', 22.28, 70.77),
    ]),
    road('rajkot', 'road-rajkot-gondal', 'Gondal Road', [
      s('Mavdi', 22.271, 70.795),
      s('Gondal Road', 22.255, 70.815),
    ]),
    road('bhavnagar', 'road-bvn-central', 'Waghawadi Road & the lake', [
      s('Ganga Chhatri', 21.775, 72.143),
      s('Nilambag', 21.7662, 72.1308),
      s('Gaurishankar Lake', 21.7436, 72.1163),
    ]),
    road('bhavnagar', 'road-bvn-palitana', 'Sihor–Palitana Road', [
      s('Sihor', 21.7077, 71.958),
      s('Palitana', 21.525, 71.83),
    ]),
    road('junagadh', 'road-jnd-central', 'MG Road & Uparkot', [
      s('Mahabat Maqbara', 21.5272, 70.46),
      s('Uparkot', 21.5237, 70.4695),
      s('Damodar Kund', 21.5256, 70.4861),
      s('Girnar Taleti', 21.527, 70.5061),
    ]),
    road('junagadh', 'road-jnd-sasan', 'Mendarda–Sasan Gir Road', [
      s('Mendarda', 21.32, 70.44),
      s('Sasan Gir', 21.1722, 70.5953),
    ]),
    road('somnath', 'road-somnath', 'Veraval–Somnath Road', [
      s('Veraval', 20.9077, 70.3679),
      s('Bhalka Tirth', 20.8999, 70.3876),
      s('Somnath', 20.888, 70.4014),
    ]),
    road('dwarka', 'road-dwarka-okha', 'Dwarka–Okha Road', [
      s('Dwarka', 22.2379, 68.9676),
      s('Nageshwar', 22.3359, 69.0869),
      s('Okha', 22.467, 69.07),
    ]),
    road('bhuj', 'road-bhuj-central', 'Station Road & Hamirsar', [
      s('Bhuj Station', 23.266, 69.6778),
      s('Hamirsar Lake', 23.2521, 69.6654),
      s('Bhujia Hill', 23.2465, 69.6907),
    ]),
    road('bhuj', 'road-bhuj-mandvi', 'Bhuj–Mandvi Road', [
      s('Madhapar', 23.2301, 69.7108),
      s('Kera', 23.0881, 69.5937),
    ]),
    road('patan', 'road-patan-modhera', 'Patan–Modhera Highway', [
      s('Patan', 23.8493, 72.1266),
      s('Chanasma', 23.716, 72.11),
      s('Modhera', 23.5838, 72.1327),
    ]),
    road('patan', 'road-patan-siddhpur', 'Patan–Siddhpur Road', [
      s('Patan', 23.8493, 72.1266),
      s('Siddhpur', 23.919, 72.379),
    ]),
    road('jamnagar', 'road-jamnagar', 'Lal Bungalow & Lakhota', [
      s('Lakhota Lake', 22.4656, 70.0645),
      s('Khambhalia Gate', 22.4608, 70.0697),
      s('Jamnagar Station', 22.4756, 70.0465),
    ]),
    road('ektanagar', 'road-ektanagar', 'Kevadia Road', [
      s('Kevadia Colony', 21.875, 73.69),
      s('Statue of Unity', 21.838, 73.7191),
      s('Sardar Sarovar Dam', 21.8303, 73.7472),
    ]),
    road('saputara', 'road-saputara', 'Waghai–Saputara Ghat Road', [
      s('Waghai', 20.77, 73.49),
      s('Saputara', 20.5797, 73.7467),
    ]),
  ];
}

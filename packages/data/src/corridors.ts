import type { Corridor, CorridorMode, Curves, PeakTag, SlotWindow, Stop } from '@bheed/core';
import { HOURS, PROFILES } from './curves';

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

const WESTERN_LINE = [
  s('Borivali', 19.229, 72.8573),
  s('Malad', 19.1871, 72.8487),
  s('Goregaon', 19.1646, 72.8493),
  s('Andheri', 19.1197, 72.8464),
  s('Vile Parle', 19.0996, 72.8437),
  s('Santacruz', 19.0817, 72.8414),
  s('Khar Road', 19.069, 72.84),
  s('Bandra', 19.0544, 72.8406),
  s('Dadar', 19.0183, 72.8436),
  s('Mumbai Central', 18.9696, 72.8194),
  s('Marine Lines', 18.9447, 72.8236),
  s('Churchgate', 18.9353, 72.827),
];

const CENTRAL_LINE = [
  s('Thane', 19.186, 72.975),
  s('Mulund', 19.1725, 72.9564),
  s('Vikhroli', 19.111, 72.928),
  s('Ghatkopar', 19.0864, 72.9081),
  s('Kurla', 19.0656, 72.8793),
  s('Dadar', 19.0186, 72.8424),
  s('Byculla', 18.979, 72.833),
  s('CSMT', 18.9398, 72.8355),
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
  s('Panvel', 18.9894, 73.1175),
  s('Nerul', 19.033, 73.0181),
  s('Vashi', 19.0631, 72.9988),
  s('Mankhurd', 19.048, 72.932),
  s('Chembur', 19.0622, 72.9006),
  s('Kurla', 19.0656, 72.8793),
  s('Wadala Road', 19.0168, 72.859),
  s('Sandhurst Road', 18.9608, 72.8391),
  s('CSMT', 18.9398, 72.8355),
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
      name: 'Western line: Borivali â†’ Churchgate',
      curves: PROFILES.transitInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'wr-north',
      name: 'Western line: Churchgate â†’ Borivali',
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
      name: 'Central line: Thane â†’ CSMT',
      curves: PROFILES.transitInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'cr-north',
      name: 'Central line: CSMT â†’ Thane',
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
      name: 'Metro Line 1: Versova â†’ Ghatkopar',
      curves: PROFILES.metroInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'metro1-west',
      name: 'Metro Line 1: Ghatkopar â†’ Versova',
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
      name: 'Harbour line: Panvel â†’ CSMT',
      curves: PROFILES.transitInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'hr-north',
      name: 'Harbour line: CSMT â†’ Panvel',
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
      name: 'Metro Line 3 (Aqua): SEEPZ â†’ Cuffe Parade',
      curves: PROFILES.metroInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'metro3-north',
      name: 'Metro Line 3 (Aqua): Cuffe Parade â†’ SEEPZ',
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
      name: 'Metro Line 2A: Dahisar â†’ Andheri West',
      curves: PROFILES.metroInbound,
      peakTags: ['office_in'],
    },
    reverse: {
      id: 'metro2a-north',
      name: 'Metro Line 2A: Andheri West â†’ Dahisar',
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
    forward: leisure('best-andheri-juhu', 'BEST bus: Andheri Stn (W) â†’ Juhu Beach'),
    reverse: {
      id: 'best-juhu-andheri',
      name: 'BEST bus: Juhu Beach â†’ Andheri Stn (W)',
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
    forward: leisure('best-dadar-juhu', 'BEST bus: Dadar â†’ Juhu Beach via Bandra'),
    reverse: {
      id: 'best-juhu-dadar',
      name: 'BEST bus: Juhu Beach â†’ Dadar via Bandra',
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
      name: 'BEST bus: Bandra Stn (W) â†’ Bandstand',
      curves: PROFILES.busLeisure,
      peakTags: ['office_out'],
    },
    reverse: {
      id: 'best-bandstand-bandra',
      name: 'BEST bus: Bandstand â†’ Bandra Stn (W)',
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
      name: 'BEST bus: CSMT â†’ Marine Drive â†’ Chowpatty',
      curves: PROFILES.busLeisure,
      peakTags: ['office_out'],
    },
    reverse: {
      id: 'best-chowpatty-csmt',
      name: 'BEST bus: Chowpatty â†’ Marine Drive â†’ CSMT',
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
      name: 'BEST bus: Dadar â†’ Prabhadevi â†’ Lower Parel',
      curves: PROFILES.busLeisure,
      peakTags: ['office_out'],
    },
    reverse: {
      id: 'best-worli-dadar',
      name: 'BEST bus: Lower Parel â†’ Prabhadevi â†’ Dadar',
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
  road('mumbai', 'road-sealink', 'Bandraâ€“Worli Sea Link', [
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
  road('mumbai', 'road-navi-mumbai', 'Sionâ€“Panvel Highway', [
    s('Chembur', 19.062, 72.9),
    s('Vashi', 19.07, 73.0),
    s('Panvel', 18.99, 73.11),
  ]),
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
];

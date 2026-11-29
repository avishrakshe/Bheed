import type { Curves, Exposure, Place, PlaceKind, SlotWindow } from '@bheed/core';
import { HOURS, PROFILES } from './curves';

interface PlaceSeed {
  id: string;
  name: string;
  kind: PlaceKind;
  lat: number;
  lng: number;
  appCapacity: number;
  typicalPlansPeak: number;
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

export const PLACES: readonly Place[] = Object.entries(SEEDS).flatMap(([cityId, seeds]) =>
  seeds.map((seed) => ({ ...KIND_DEFAULTS[seed.kind], ...seed, cityId })),
);

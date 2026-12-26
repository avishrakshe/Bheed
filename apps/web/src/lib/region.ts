/** Bheed covers Gujarat and Maharashtra. Other cities stay in the data and API but are not offered. */
export const DEFAULT_CITY = 'vadodara';

export type Region = 'gujarat' | 'maharashtra';

/** Gujarat's cities, by id; every other city the app offers is in Maharashtra (a test checks). */
const GUJARAT = new Set([
  'vadodara',
  'ahmedabad',
  'surat',
  'rajkot',
  'bhavnagar',
  'junagadh',
  'somnath',
  'dwarka',
  'bhuj',
  'jamnagar',
  'patan',
  'ektanagar',
  'saputara',
  'anand',
  'nadiad',
  'dholka',
  'bharuch',
  'navsari',
  'valsad',
  'vyara',
  'godhra',
  'dahod',
  'chhotaudepur',
  'mehsana',
  'palanpur',
  'tharad',
  'himatnagar',
  'modasa',
  'surendranagar',
  'botad',
  'mahuva',
  'amreli',
  'porbandar',
  'morbi',
  'gandhidham',
  'mandvi',
  'lakhpat',
  'whiterann',
  'dholavira',
]);

export const regionOf = (cityId: string): Region =>
  GUJARAT.has(cityId) ? 'gujarat' : 'maharashtra';

export function isOffered(city: { state: string; status: string }): boolean {
  return (
    city.status !== 'coming_soon' && (city.state === 'Gujarat' || city.state === 'Maharashtra')
  );
}

/** Hashtags people post a city's hidden gems under, the main one first. All are on the API's list. */
const CITY_TAGS: Record<string, readonly string[]> = {
  mumbai: ['hiddengemsofmumbai', 'hiddengemofmumbai', 'mumbaihiddengems', 'unseenmumbai'],
  vadodara: ['hiddengemsofvadodara', 'hiddengemofvadodara', 'hiddenvadodara'],
  ahmedabad: ['hiddengemsofahmedabad'],
  pune: ['hiddengemsofpune', 'punehiddengems'],
  nashik: ['nashikhiddengems'],
  nagpur: ['nagpurhiddengems'],
  kolhapur: ['kolhapurhiddengems'],
};
const REGION_TAGS: Record<Region, readonly string[]> = {
  gujarat: ['hiddengemsofgujarat', 'gujarathiddengems'],
  maharashtra: ['hiddengemsofmaharashtra', 'unexploredmaharashtra'],
};
/** Some regions share one hashtag between their cities. */
const KONKAN = new Set(['alibag', 'raigad', 'dapoli', 'ratnagiri', 'sindhudurg']);
const KUTCH = new Set(['bhuj', 'gandhidham', 'mandvi', 'lakhpat', 'whiterann', 'dholavira']);

export interface GemTag {
  tag: string;
  /** True when every post under the tag is about the city; otherwise its caption has to name it. */
  own: boolean;
}

/** Where to look for a city's hidden gems on Instagram: its own hashtags, then the shared ones. */
export function gemTags(cityId: string): GemTag[] {
  const own = CITY_TAGS[cityId] ?? [];
  const shared = [
    ...(KONKAN.has(cityId) ? ['hiddengemsofkonkan'] : []),
    ...(KUTCH.has(cityId) ? ['hiddengemsofkutch'] : []),
    ...REGION_TAGS[regionOf(cityId)],
    'hiddengem',
    'hiddengems',
    'unseenplace',
  ];
  return [...own.map((tag) => ({ tag, own: true })), ...shared.map((tag) => ({ tag, own: false }))];
}

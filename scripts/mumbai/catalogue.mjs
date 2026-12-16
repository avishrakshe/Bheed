/**
 * Mumbai, Thane, Navi Mumbai, Vasai and Kalyan places, by English Wikipedia article.
 * `node scripts/mumbai/fetch.mjs` reads this list and writes packages/data/src/mumbai.generated.json
 * with coordinates, descriptions and photos.
 *
 * Row: [place id, Wikipedia title, kind, flags?, overrides?]
 *   id        a Mumbai place already in packages/data/src/places.ts gets photos and an introduction;
 *             a new id becomes a destination at Wikidata's point
 *   kind      Bheed place kind (crowd curve + label)
 *   flags     'hidden' marks a hidden gem (shown in Explore's hidden gems and the Hidden spots reels)
 *   overrides { name, lat, lng } when Wikipedia's title or point is not the visitor's one
 */
export const CATALOGUE = [
  // Already destinations: photos and introductions only.
  ['juhu-beach', 'Juhu Beach', 'beach'],
  ['marine-drive', 'Marine Drive, Mumbai', 'beach'],
  ['bandstand', 'Bandstand Promenade', 'beach'],
  ['phoenix-palladium', 'High Street Phoenix', 'mall'],
  ['r-city-ghatkopar', 'R City Mall', 'mall'],
  ['siddhivinayak', 'Siddhivinayak Temple, Mumbai', 'temple'],
  ['crawford-market', 'Crawford Market', 'market'],
  ['sgnp', 'Sanjay Gandhi National Park', 'park'],
  ['wankhede', 'Wankhede Stadium', 'stadium'],
  ['gateway-of-india', 'Gateway of India', 'monument'],
  ['girgaum-chowpatty', 'Girgaon Chowpatty', 'beach'],
  ['aksa-beach', 'Aksa Beach', 'beach'],
  ['haji-ali', 'Haji Ali Dargah', 'temple'],
  ['mahalaxmi-temple', 'Mahalakshmi Temple, Mumbai', 'temple'],
  ['babulnath', 'Babulnath', 'temple'],
  ['mount-mary', 'Mount Mary Church, Bandra', 'temple'],
  ['shivaji-park', 'Shivaji Park', 'park'],
  ['hanging-gardens', 'Hanging Gardens of Mumbai', 'park'],
  ['byculla-zoo', 'Byculla Zoo', 'park'],
  ['powai-lake', 'Powai Lake', 'park'],
  ['csmvs-museum', 'Chhatrapati Shivaji Maharaj Vastu Sangrahalaya', 'museum'],
  ['nehru-science-centre', 'Nehru Science Centre', 'museum'],
  ['infiniti-malad', 'Infiniti Mall', 'mall'],
  ['phoenix-kurla', 'Phoenix Marketcity (Mumbai)', 'mall'],
  ['linking-road', 'Linking Road', 'market'],
  ['colaba-causeway', 'Colaba Causeway', 'market'],
  ['lokhandwala-market', 'Lokhandwala Complex', 'market'],

  // Powai and IIT Bombay
  ['iit-bombay', 'Indian Institute of Technology Bombay', 'campus', '', { name: 'IIT Bombay' }],
  [
    'hiranandani-gardens',
    'Hiranandani Gardens',
    'market',
    '',
    { name: 'Hiranandani Gardens, Powai' },
  ],
  ['aarey-forest', 'Aarey Milk Colony', 'nature', '', { name: 'Aarey Forest' }],
  ['mahakali-caves', 'Mahakali Caves', 'heritage', 'hidden'],
  ['jogeshwari-caves', 'Jogeshwari Caves', 'heritage', 'hidden'],
  ['gilbert-hill', 'Gilbert Hill', 'nature', 'hidden'],

  // Thane
  ['upvan-lake', 'Upvan Lake', 'lake', '', { name: 'Upvan Lake, Thane' }],
  ['masunda-lake', 'Masunda Lake', 'lake', '', { name: 'Masunda Lake (Talao Pali), Thane' }],
  ['lake-shore-thane', 'Viviana Mall', 'mall', '', { name: 'Viviana Mall, Thane' }],
  ['korum-mall', 'Korum Mall', 'mall', '', { name: 'Korum Mall, Thane' }],
  ['ghodbunder-fort', 'Ghodbunder Fort', 'fort', 'hidden'],

  // Navi Mumbai
  ['dy-patil-stadium', 'DY Patil Stadium', 'stadium', '', { name: 'DY Patil Stadium, Nerul' }],
  ['central-park-kharghar', 'Central Park, Kharghar', 'park'],
  ['nexus-seawoods', 'Seawoods Grand Central', 'mall', '', { name: 'Nexus Seawoods' }],

  // North: Borivali, Gorai, Vasai
  ['kanheri-caves', 'Kanheri Caves', 'heritage'],
  ['global-vipassana-pagoda', 'Global Vipassana Pagoda', 'temple'],
  ['mandapeshwar-caves', 'Mandapeshwar Caves', 'heritage', 'hidden'],
  ['vasai-fort', 'Vasai Fort', 'fort', 'hidden', { name: 'Vasai Fort' }],

  // Kalyan
  ['durgadi-fort', 'Durgadi Fort', 'fort', 'hidden', { name: 'Durgadi Fort, Kalyan' }],

  // South Mumbai heritage
  ['kala-ghoda', 'Kala Ghoda', 'heritage', '', { name: 'Kala Ghoda Art District' }],
  ['jehangir-art-gallery', 'Jehangir Art Gallery', 'museum'],
  ['flora-fountain', 'Flora Fountain', 'monument'],
  [
    'asiatic-society',
    'Asiatic Society of Mumbai',
    'heritage',
    '',
    { name: 'Asiatic Society Library' },
  ],
  ['mani-bhavan', 'Mani Bhavan', 'museum'],
  ['bhau-daji-lad-museum', 'Dr. Bhau Daji Lad Museum', 'museum'],
  ['banganga-tank', 'Banganga Tank', 'heritage', 'hidden'],
  ['afghan-church', 'Afghan Church', 'heritage', 'hidden'],
  ['chor-bazaar', 'Chor Bazaar', 'market'],
  ['zaveri-bazaar', 'Zaveri Bazaar', 'market'],
  ['sewri-fort', 'Sewri Fort', 'fort', 'hidden'],
  ['worli-fort', 'Worli Fort', 'fort', 'hidden'],
  [
    'bandra-fort',
    'Castella de Aguada',
    'fort',
    'hidden',
    { name: 'Bandra Fort (Castella de Aguada)' },
  ],
];

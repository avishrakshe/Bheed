/**
 * Mumbai, Thane, Navi Mumbai, Vasai and Kalyan places, by English Wikipedia article or Wikidata id.
 * `node scripts/mumbai/fetch.mjs` reads this list and writes packages/data/src/mumbai.generated.json
 * with coordinates, descriptions and photos.
 *
 * Row: [place id, Wikipedia title or Wikidata id, kind, flags?, overrides?]
 *   id        a Mumbai place already in packages/data/src/places.ts gets photos and an introduction;
 *             a new id becomes a destination at Wikidata's point
 *   kind      Bheed place kind (crowd curve + label)
 *   flags     'hidden' marks a hidden gem (shown in Explore's hidden gems and the Hidden spots reels)
 *             Places closed to visitors (navy forts, private houses) are left out on purpose.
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

  // South Mumbai, beyond the postcard
  ['elephanta-caves', 'Q649384', 'heritage', '', { name: 'Elephanta Caves' }],
  ['rajabai-clock-tower', 'Q7285587', 'monument'],
  ['mumbadevi-temple', 'Q3520892', 'temple', '', { name: 'Mumbadevi Temple' }],
  ['jama-masjid-mumbai', 'Q4159791', 'mosque'],
  ['kamala-nehru-park', 'Q6355601', 'park'],
  ['ngma-mumbai', 'Q15261119', 'museum'],
  ['khotachiwadi', 'Q6402604', 'heritage', 'hidden', { name: 'Khotachiwadi, Girgaon' }],
  ['matharpacady', 'Q6786809', 'heritage', 'hidden', { name: 'Matharpacady Village, Mazgaon' }],
  ['st-thomas-cathedral', 'Q7591927', 'temple', 'hidden', { name: 'St. Thomas Cathedral, Fort' }],
  ['holy-name-cathedral', 'Q855497', 'temple', 'hidden', { name: 'Cathedral of the Holy Name' }],
  ['gloria-church', 'Q5571343', 'temple', 'hidden', { name: 'Gloria Church, Byculla' }],
  ['knesset-eliyahoo', 'Q6421993', 'heritage', 'hidden', { name: 'Knesset Eliyahoo Synagogue' }],
  ['magen-david', 'Q16950011', 'heritage', 'hidden', { name: 'Magen David Synagogue, Byculla' }],
  ['gate-of-mercy', 'Q5527023', 'heritage', 'hidden', { name: 'Gate of Mercy Synagogue' }],
  ['raudat-tahera', 'Q7296114', 'mosque', 'hidden', { name: 'Raudat Tahera' }],
  ['walkeshwar-temple', 'Q7962402', 'temple', 'hidden'],
  ['radha-gopinath-temple', 'Q17005917', 'temple', 'hidden', { name: 'ISKCON Girgaon' }],
  ['david-sassoon-library', 'Q4120540', 'heritage', 'hidden'],
  ['horniman-circle', 'Q5904402', 'park', 'hidden', { name: 'Horniman Circle Garden' }],
  ['wadia-clock-tower', 'Q97188937', 'monument', 'hidden', { name: 'Wadia Clock Tower, Fort' }],
  ['kitab-khana', 'Q96904740', 'market', 'hidden', { name: 'Kitab Khana Bookshop' }],
  ['rbi-monetary-museum', 'Q61499023', 'museum', 'hidden'],
  ['indian-cinema-museum', 'Q61375675', 'museum', 'hidden'],
  ['royal-opera-house', 'Q3210038', 'heritage', 'hidden', { name: 'Royal Opera House, Girgaon' }],
  ['august-kranti-maidan', 'Q5589979', 'monument', 'hidden', { name: 'August Kranti Maidan' }],
  ['khada-parsi', 'Q139501815', 'monument', 'hidden', { name: 'Khada Parsi, Byculla' }],
  ['mazgaon-gardens', 'Q15229742', 'park', 'hidden', { name: 'Joseph Baptista Gardens, Mazgaon' }],
  ['colaba-woods', 'Q24906266', 'park', 'hidden'],
  ['sassoon-docks', 'Q7425788', 'market', 'hidden', { name: 'Sassoon Docks, Colaba' }],
  ['dhobi-ghat', 'Q5269642', 'heritage', 'hidden', { name: 'Mahalaxmi Dhobi Ghat' }],

  // Dadar, Mahim, Bandra, Sion and Kurla
  ['chaitya-bhoomi', 'Q17001591', 'monument', '', { name: 'Chaitya Bhoomi, Dadar' }],
  ['st-michaels-mahim', 'Q7590663', 'temple', '', { name: "St. Michael's Church, Mahim" }],
  ['joggers-park', 'Q6214744', 'park', '', { name: "Joggers' Park, Bandra" }],
  ['dadar-parsi-colony', 'Q3366054', 'heritage', 'hidden'],
  ['parel-relief', 'Q84135942', 'heritage', 'hidden', { name: 'Parel Relief (Shiva sculpture)' }],
  ['mahim-fort', 'Q3633207', 'fort', 'hidden'],
  ['riwa-fort', 'Q7338999', 'fort', 'hidden', { name: 'Riwa Fort (Kala Qilla), Sion' }],
  ['sion-fort', 'Q7525357', 'fort', 'hidden', { name: 'Sion Hillock Fort' }],
  ['best-museum', 'Q141624129', 'museum', 'hidden', { name: 'BEST Transport Museum' }],
  ['st-andrews-bandra', 'Q7586832', 'temple', 'hidden', { name: "St. Andrew's Church, Bandra" }],
  ['bandra-talao', 'Q4854692', 'lake', 'hidden', { name: 'Bandra Talao' }],
  ['holy-cross-kurla', 'Q5885129', 'temple', 'hidden'],
  ['holy-trinity-powai', 'Q30624839', 'temple', 'hidden'],

  // Northern coast: Marve, Gorai, Uttan, Vasai and Virar
  ['marve-beach', 'Q6778535', 'beach', 'hidden', { name: 'Marve Beach, Malad' }],
  ['gorai-beach', 'Q87086043', 'beach', 'hidden'],
  ['uttan-lighthouse', 'Q89104801', 'monument', 'hidden'],
  ['dongri-fort', 'Q5296013', 'fort', 'hidden', { name: 'Dongri Fort (Dharavi Fort), Uttan' }],
  [
    'st-jerome-kashimira',
    'Q60169488',
    'temple',
    'hidden',
    { name: 'St. Jerome Church, Kashimira' },
  ],
  ['tungareshwar', 'Q60753866', 'nature', 'hidden'],
  ['tungareshwar-temple', 'Q104861310', 'temple', 'hidden'],
  ['jivdani-temple', 'Q6203463', 'temple', '', { name: 'Jivdani Temple, Virar' }],
  ['arnala-fort', 'Q3778583', 'fort', 'hidden'],
  ['vajreshwari-temple', 'Q7908958', 'temple', 'hidden'],

  // Thane, Kalyan and Ambernath
  ['st-john-thane', 'Q7588954', 'temple', 'hidden', { name: 'St. John the Baptist Church, Thane' }],
  ['kopineshwar-temple', 'Q6431119', 'temple', 'hidden', { name: 'Kopineshwar Temple, Thane' }],
  ['mumbra-devi', 'Q112578137', 'temple', 'hidden'],
  ['parsik-hill', 'Q15265526', 'nature', 'hidden'],
  ['ambernath-shiv-temple', 'Q7499202', 'temple', 'hidden', { name: 'Ambernath Shiv Temple' }],
  ['titwala-ganesh', 'Q7508175', 'temple', '', { name: 'Titwala Ganesh Temple' }],
  ['birla-mandir-shahad', 'Q4916533', 'temple'],

  // Navi Mumbai and the hills behind it
  ['belapur-fort', 'Q4881907', 'fort', 'hidden'],
  ['pandavkada-falls', 'Q7130533', 'nature', 'hidden', { name: 'Pandavkada Falls, Kharghar' }],
  ['dronagiri-fort', 'Q24950049', 'fort', 'hidden', { name: 'Dronagiri Fort, Uran' }],
  ['karnala-bird-sanctuary', 'Q6372818', 'nature', 'hidden'],
  ['karnala-fort', 'Q3827807', 'fort', 'hidden'],
  ['malanggad', 'Q6741274', 'fort', 'hidden', { name: 'Malanggad (Haji Malang)' }],
  ['prabalgad', 'Q7237204', 'fort', 'hidden', { name: 'Prabalgad Fort' }],
  ['kalavantin-durg', 'Q16508414', 'nature', 'hidden'],
  ['irshalgad', 'Q13115923', 'fort', 'hidden'],
  ['vikatgad', 'Q13118841', 'fort', 'hidden', { name: 'Vikatgad (Peb Fort)' }],
  ['manikgad', 'Q13119866', 'fort', 'hidden'],
];

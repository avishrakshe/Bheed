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
    cityId: 'palanpur',
    maps: 'Aravalli Trails, Palanpur',
  },
  {
    code: 'DaVaFpkSG4z',
    creator: 'siddharthajoshi',
    title: 'Sarkhej Roza, the quiet lakeside tombs of Ahmedabad',
    cityId: 'ahmedabad',
    placeId: 'sarkhej-roza',
  },
  {
    code: 'DZ7tVXVyBkk',
    creator: 'siddharthajoshi',
    title: 'The pols, Ahmedabad’s centuries-old neighbourhoods',
    cityId: 'ahmedabad',
    maps: 'Khadia, Ahmedabad',
  },
  {
    code: 'DMFpi_8SCG-',
    creator: 'ahmedabad.updates',
    title: 'The Dutch tombs beside Kankaria Lake',
    cityId: 'ahmedabad',
    placeId: 'dutch-tombs-ahmedabad',
  },
  {
    code: 'DguomPuRPkM',
    creator: 'gujarattourism',
    title: 'Ambapur stepwell, the quieter one near Adalaj',
    cityId: 'ahmedabad',
    placeId: 'ambapur-stepwell',
  },
  {
    code: 'DYwv7PvhFYU',
    creator: 'javid_k_vlogs',
    title: 'Parth waterfall, an hour from Surat',
    cityId: 'surat',
    maps: 'Parth Waterfall, Malekpor, Gujarat',
  },
  {
    code: 'DerX7bpIBt4',
    creator: 'gj5_suratcity',
    title: 'A calm spot by the Tapi, away from the city',
    cityId: 'surat',
  },
  {
    code: 'DYwxNf0Io9F',
    creator: 'xplor_avi17',
    title: 'Gandhi Bagh, a green pause in the middle of Surat',
    cityId: 'surat',
    maps: 'Gandhi Bagh, Surat',
  },
  {
    code: 'DdEAs02tX3P',
    creator: 'gujarattourism',
    title: 'Lashkari Vav, a lesser-known stepwell in Uparkot',
    cityId: 'junagadh',
    maps: 'Uparkot Fort, Junagadh',
  },
  {
    code: 'DTaa6fZiAvF',
    creator: 'vagh_tours',
    title: 'The ancient Buddhist caves of Junagadh',
    cityId: 'junagadh',
    placeId: 'khapra-kodiya-caves',
  },
  {
    code: 'DgcPKXcxg1h',
    creator: 'gujarattourism',
    title: 'Clear blue water at Shivrajpur',
    cityId: 'dwarka',
    placeId: 'shivrajpur-beach',
  },
  {
    code: 'Dc8U9jRAjyH',
    creator: 'gujforestdept',
    title: 'Narara, where you walk on the sea floor at low tide',
    cityId: 'jamnagar',
    maps: 'Narara Marine National Park',
  },
  {
    code: 'DY4eTstDTy7',
    creator: 'gujarattourism',
    title: 'Blackbucks in the golden grass of Velavadar',
    cityId: 'bhavnagar',
    placeId: 'blackbuck-national-park-velavadar',
  },
  {
    code: 'CczK-1UsGAX',
    creator: 'gujarattourism',
    title: 'Talaja, 30 rock-cut caves on one hill',
    cityId: 'mahuva',
    placeId: 'talaja-caves',
  },
  {
    code: 'CtDk4DOJh61',
    creator: 'gujarattourism',
    title: 'Vadnagar, a small town with a very long history',
    cityId: 'mehsana',
    placeId: 'vadnagar',
  },
  {
    code: 'DHgAVDJMAtT',
    creator: 'aemvadnagar',
    title: 'Vadnagar, Modhera, Patan and Taranga in one trail',
    cityId: 'mehsana',
  },
  {
    code: 'CEZj0kznnIi',
    creator: 'gujarattouristguide',
    title: 'Polo Forest: ruined temples, a dam and an echo point',
    cityId: 'himatnagar',
    placeId: 'polo-forest',
  },
  {
    code: 'C3usj8sy3eT',
    creator: 'the.indiaexplorer',
    title: 'Polo Forest, a green secret near Vijaynagar',
    cityId: 'himatnagar',
    placeId: 'polo-forest',
  },
  {
    code: 'Cul_xmkABUF',
    creator: 'exploringgujarat',
    title: 'Polo Forest in the monsoon',
    cityId: 'himatnagar',
    placeId: 'polo-forest',
  },
  {
    code: 'DgaHJmVzyXs',
    creator: 'gujarattourscompany',
    title: 'The Tarmi–Sanjeli road, Gujarat’s mini Ladakh',
    cityId: 'dahod',
    maps: 'Sanjeli, Dahod, Gujarat',
  },
  {
    code: 'DWY0A02k-j5',
    creator: 'heyvalsad',
    title: 'Eleven places for a day out from Valsad',
    cityId: 'valsad',
  },
  {
    code: 'DEz0djWSz13',
    creator: 'iamghoomketu',
    title: 'Road to Infinity, from Dholavira to Bhachau',
    cityId: 'dholavira',
    maps: 'Road to Infinity, Dholavira, Kutch',
  },
  {
    code: 'DhQdvT1oYgt',
    creator: 'mowniee_j',
    title: 'Kutch in two days',
    cityId: 'bhuj',
  },
  {
    code: 'DhYD-GVxY0K',
    creator: 'staydineunwindd',
    title: 'Five places in Kutch worth the drive',
    cityId: 'bhuj',
  },
  {
    code: 'DYhWfb9M_sg',
    creator: 'amazingbharuch',
    title: 'Bharuch, from its old lanes to the Golden Bridge',
    cityId: 'bharuch',
    placeId: 'golden-bridge-bharuch',
  },
  {
    code: 'DgCv7R_B2KF',
    creator: 'amazingbharuch',
    title: 'A walk through one of India’s oldest living cities',
    cityId: 'bharuch',
    maps: 'Bharuch old town',
  },
  {
    code: 'DYo30f6MSdG',
    creator: 'amazingbharuch',
    title: 'Weekend escapes a short drive from Bharuch',
    cityId: 'bharuch',
  },
  {
    code: 'DdMN0ZVAi9H',
    creator: 'masterarc_',
    title: 'The Khambhat road trip, palms on both sides',
    cityId: 'anand',
    maps: 'Khambhat, Gujarat',
  },
  {
    code: 'DbaPLcrtajG',
    creator: 'gujarattourism',
    title: 'Barda Hills, green and quiet in the monsoon',
    cityId: 'porbandar',
    placeId: 'barda-wildlife-sanctuary',
  },
  {
    code: 'DYCaEb-Abp9',
    creator: 'gujarattourism',
    title: 'A day with the dinosaurs of Raiyoli',
    cityId: 'godhra',
    placeId: 'balasinor-raiyoli-dinosaur-park',
  },
  {
    code: 'DNKX6FkNn_L',
    creator: 'ankit_editzzz01',
    title: 'Hathni Mata waterfall, tucked under a cave',
    cityId: 'chhotaudepur',
    maps: 'Hathni Mata Waterfall, Gujarat',
  },
  {
    code: 'DCiYOioIMDv',
    creator: 'madhuonthego',
    title: 'The wild side of the Little Rann',
    cityId: 'surendranagar',
    placeId: 'indian-wild-ass-sanctuary',
  },
  {
    code: 'DddRV8ctSmh',
    creator: 'gujarattourism',
    title: 'Anhal Gadh, an old fort in green hills near Gondal',
    cityId: 'rajkot',
    maps: 'Analgadh, Gondal, Gujarat',
  },
  {
    code: 'DZuk85StW_e',
    creator: 'gujarattourism',
    title: 'Khirasara Palace, a royal fort outside Rajkot',
    cityId: 'rajkot',
    maps: 'Khirasara Palace, Rajkot',
  },
  {
    code: 'DEbgVVXJF0a',
    creator: 'dangi_official__',
    title: 'Dandi beach, wide sand and a famous history',
    cityId: 'navsari',
    placeId: 'dandi-beach',
  },
  {
    code: 'DWwIGvigZzo',
    creator: 'seasonaltraveler_',
    title: 'Vijaya Vilas Palace by the sea',
    cityId: 'mandvi',
    placeId: 'vijaya-vilas-palace-mandvi',
  },
  {
    code: 'Db-4PEDBM28',
    creator: 'savaniheritage',
    title: 'Lakhpat Fort, walls at the edge of the Rann',
    cityId: 'lakhpat',
    placeId: 'lakhpat-fort',
  },
  {
    code: 'DG7aW9oy2A1',
    creator: 'bob_rupani',
    title: 'Lakhpat, the port that became a ghost town',
    cityId: 'lakhpat',
    placeId: 'lakhpat-fort',
  },
  {
    code: 'DOV4-WEDXEn',
    creator: 'gujforestdept',
    title: 'Jamjir waterfall, deep in Gir',
    cityId: 'somnath',
    maps: 'Jamjir Waterfall, Gujarat',
  },
  {
    code: 'DgKoL-zIPN-',
    creator: 'visitnadabet',
    title: 'Nadabet, the border parade and its stories',
    cityId: 'tharad',
    placeId: 'nadabet-seema-darshan',
  },
  {
    code: 'DhBnXNyosOa',
    creator: 'tripkabudget.in',
    title: 'Four hidden places in the Tapi hills',
    cityId: 'vyara',
  },
  {
    code: 'DXO453FiK9r',
    creator: 'oneofakind_india',
    title: 'Lothal, a harbour from 4,500 years ago',
    cityId: 'dholka',
    placeId: 'lothal',
  },
  {
    code: 'DS-UmFdj0Lt',
    creator: 'asi.goi',
    title: 'Digging at Lothal again after sixty years',
    cityId: 'dholka',
    placeId: 'lothal',
  },
  {
    code: 'DB8gUiRO19u',
    creator: 'aaku_s98',
    title: 'The carved walls of Shamlaji',
    cityId: 'modasa',
    placeId: 'shamlaji',
  },
  {
    code: 'CT2J15mlb-n',
    creator: 'jaydeepdpatel',
    title: 'Khodiyar Dam from above in the monsoon',
    cityId: 'amreli',
    placeId: 'khodiyar-dam-dhari',
  },
  {
    code: 'DbU0FmDFk-D',
    creator: 'thefernwisteriaresortdhari',
    title: 'Sunset over Khodiyar Dam',
    cityId: 'amreli',
    placeId: 'khodiyar-dam-dhari',
  },
  {
    code: 'ClylBC1hyXO',
    creator: 'time.totravel2022',
    title: 'The story of Morbi’s Mani Mandir',
    cityId: 'morbi',
    placeId: 'mani-mandir-morbi',
  },
  {
    code: 'DbBIH4dtGuR',
    creator: 'city_of_peacocks_morbi',
    title: 'Morbi, the city of peacocks',
    cityId: 'morbi',
    maps: 'Morbi, Gujarat',
  },
  {
    code: 'DZVAQBbs58i',
    creator: 'indian_meet',
    title: 'Galteshwar Van, a forest garden by the Mahi',
    cityId: 'nadiad',
    maps: 'Galteshwar Van, Gujarat',
  },
  {
    code: 'DWBcKJKkUw7',
    creator: 'xplor_avi17',
    title: 'Vishal Khadi, a forest camp by the water',
    cityId: 'ektanagar',
    maps: 'Vishal Khadi Eco Campsite, Gujarat',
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
  dholka: ['lothal'],
  ektanagar: ['kevadia', 'statue of unity'],
  whiterann: ['dhordo', 'rann of kutch'],
  himatnagar: ['vijaynagar'],
  surendranagar: ['dhrangadhra'],
  chhotaudepur: ['chhota udaipur'],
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

/** A reel of a whole city says how far that city is only from here on: nearer, it says nothing. */
const CITY_KM = 20;

/**
 * Every reel, the nearest to the person first. A reel of a known place is measured to that place,
 * any other to its city; `km` is null when that would be too rough to show.
 */
export function reelsNear(
  point: LatLng,
  reels: readonly CuratedReel[],
  cities: readonly (LatLng & { id: string })[],
  places: readonly (LatLng & { id: string })[],
): { reel: CuratedReel; km: number | null }[] {
  const cityAt = new Map(cities.map((c) => [c.id, c]));
  const placeAt = new Map(places.map((p) => [p.id, p]));
  return reels
    .map((reel) => {
      const place = placeAt.get(reel.placeId ?? '');
      const at = place ?? cityAt.get(reel.cityId ?? '');
      const away = at ? haversineKm(point, at) : Infinity;
      const known = at !== undefined && (place !== undefined || away >= CITY_KM);
      return { reel, away, km: known ? away : null };
    })
    .sort((a, b) => (a.away === b.away ? 0 : a.away - b.away))
    .map(({ reel, km }) => ({ reel, km }));
}

/**
 * Photos for the site, all from Wikimedia Commons and used under their free licences. They are
 * credited in the footer (see CREDITS). `src` is the 1920 px rendition; use `sized` for smaller.
 */
export interface Photo {
  src: string;
  alt: string;
  where: string;
  author: string;
  license: string;
  page: string;
}

/** Commons renders thumbnails at fixed widths: 500, 960, 1280 and 1920 work well here. */
export function sized(src: string, width: 500 | 960 | 1280 | 1920): string {
  return src.replace(/\/1920px-/, `/${width}px-`);
}

export const PHOTOS = {
  mumbaiNight: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5c/Marine_Lines_Mumbai_2021.jpg/1920px-Marine_Lines_Mumbai_2021.jpg',
    alt: 'Marine Lines and the Marine Drive sea face at night',
    where: 'Mumbai',
    author: 'Dr Vikramjit Kakati',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Marine_Lines_Mumbai_2021.jpg',
  },
  marineEvening: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0e/Mumbai_03-2016_46_evening_at_Marine_Drive.jpg/1920px-Mumbai_03-2016_46_evening_at_Marine_Drive.jpg',
    alt: 'Marine Drive, evening',
    where: 'Mumbai',
    author: 'A.Savin',
    license: 'FAL',
    page: 'https://commons.wikimedia.org/wiki/File:Mumbai_03-2016_46_evening_at_Marine_Drive.jpg',
  },
  gateway: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Gateway_of_India_in_the_evening%2C_Mumbai%2C_India.jpg/1920px-Gateway_of_India_in_the_evening%2C_Mumbai%2C_India.jpg',
    alt: 'Gateway of India',
    where: 'Mumbai',
    author: 'SriSriChinmaya',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Gateway_of_India_in_the_evening,_Mumbai,_India.jpg',
  },
  seaLink: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/d/d5/Bandra_worli_sea-link_at_sunset.jpg',
    alt: 'Bandra-Worli Sea Link',
    where: 'Mumbai',
    author: 'Capturedmumbai',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Bandra_worli_sea-link_at_sunset.jpg',
  },
  cst: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Chhatrapati_Shivaji_Terminus_%28Victoria_Terminus%29.jpg/1920px-Chhatrapati_Shivaji_Terminus_%28Victoria_Terminus%29.jpg',
    alt: 'Chhatrapati Shivaji Terminus',
    where: 'Mumbai',
    author: 'Joe Ravi',
    license: 'CC BY-SA 3.0',
    page: 'https://commons.wikimedia.org/wiki/File:Chhatrapati_Shivaji_Terminus_(Victoria_Terminus).jpg',
  },
  local: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/10/Mumbai_Suburban_Railway_passengers_hanging_off_doors_Mumbai_India_17Aug2006.jpg/1920px-Mumbai_Suburban_Railway_passengers_hanging_off_doors_Mumbai_India_17Aug2006.jpg',
    alt: 'A Mumbai local',
    where: 'Mumbai',
    author: 'Everhard van Eimeren',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Mumbai_Suburban_Railway_passengers_hanging_off_doors_Mumbai_India_17Aug2006.jpg',
  },
  ellora: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2c/Kailasa_Ellora.jpg/1920px-Kailasa_Ellora.jpg',
    alt: 'Kailasa temple, Ellora',
    where: 'Maharashtra',
    author: 'Shishirdasika',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Kailasa_Ellora.jpg',
  },
  ghats: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c0/Monsoon_clouds_in_Western_ghats.jpg/1920px-Monsoon_clouds_in_Western_ghats.jpg',
    alt: 'Monsoon clouds over the Panchgani plateau',
    where: 'Western Ghats, Maharashtra',
    author: 'Cpangarkar',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Monsoon_clouds_in_Western_ghats.jpg',
  },
  kondana: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/69/Kondana.jpg/1920px-Kondana.jpg',
    alt: 'Kondana caves',
    where: 'near Karjat, Maharashtra',
    author: 'Sreeyash6394',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Kondana.jpg',
  },
  rann: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/01/White_salt_desert_at_Rann_of_Kutch.jpg/1920px-White_salt_desert_at_Rann_of_Kutch.jpg',
    alt: 'The road to Dholavira across the Rann of Kutch',
    where: 'Kutch, Gujarat',
    author: 'Prof Ranga Sai',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:White_salt_desert_at_Rann_of_Kutch.jpg',
  },
  dwarka: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/02/Dwarkadhish_Temple_20.jpg/1920px-Dwarkadhish_Temple_20.jpg',
    alt: 'Dwarkadhish temple by the Gomti river',
    where: 'Dwarka, Gujarat',
    author: 'Kridha20',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Dwarkadhish_Temple_20.jpg',
  },
  unity: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fa/Statue_of_Unity_-_View_from_the_other_bank_of_Narmada.jpg/1920px-Statue_of_Unity_-_View_from_the_other_bank_of_Narmada.jpg',
    alt: 'Statue of Unity, from across the Narmada',
    where: 'Ekta Nagar, Gujarat',
    author: 'Pradeep717',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Statue_of_Unity_-_View_from_the_other_bank_of_Narmada.jpg',
  },
  raniKiVav: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e4/Rani_ki_vav_12.jpg/1920px-Rani_ki_vav_12.jpg',
    alt: 'Rani ki Vav',
    where: 'Patan, Gujarat',
    author: 'Bernard Gagnon',
    license: 'CC BY-SA 3.0',
    page: 'https://commons.wikimedia.org/wiki/File:Rani_ki_vav_12.jpg',
  },
  adalaj: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e2/Adalaj_Stepwell_first_floor_views.jpg/1920px-Adalaj_Stepwell_first_floor_views.jpg',
    alt: 'Adalaj stepwell',
    where: 'Gandhinagar, Gujarat',
    author: 'Pandyavaibh',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Adalaj_Stepwell_first_floor_views.jpg',
  },
  champaner: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/12/Jami_Masjid_-_Champaner-Pavagadh_Archaeological_Park_-_Gujarat_-_DSC027.jpg/1920px-Jami_Masjid_-_Champaner-Pavagadh_Archaeological_Park_-_Gujarat_-_DSC027.jpg',
    alt: 'A carved pillar of the Jami Masjid, Champaner',
    where: 'Panchmahal, Gujarat',
    author: 'Snehrashmi',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Jami_Masjid_-_Champaner-Pavagadh_Archaeological_Park_-_Gujarat_-_DSC027.jpg',
  },
  somnath: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Guj21_Somnath_Triveni_Sangamam_Gull_silhouette_in_setting_sun.jpg/1920px-Guj21_Somnath_Triveni_Sangamam_Gull_silhouette_in_setting_sun.jpg',
    alt: 'A gull at sunset, Triveni Sangam',
    where: 'Somnath, Gujarat',
    author: 'VasuVR',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Guj21_Somnath_Triveni_Sangamam_Gull_silhouette_in_setting_sun.jpg',
  },
  gir: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/19/Asiatic_Lion_Royal_Walk_at_Gir_National_Park%2C_Gujrat%2C_India.jpg/1920px-Asiatic_Lion_Royal_Walk_at_Gir_National_Park%2C_Gujrat%2C_India.jpg',
    alt: 'An Asiatic lion in Gir',
    where: 'Gir, Gujarat',
    author: 'Rohit Sharma',
    license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Asiatic_Lion_Royal_Walk_at_Gir_National_Park,_Gujrat,_India.jpg',
  },
  saputara: {
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/Saputara%2C_Gujarat%2C_India_-_panoramio.jpg/1920px-Saputara%2C_Gujarat%2C_India_-_panoramio.jpg',
    alt: 'Saputara',
    where: 'Dang district, Gujarat',
    author: 'ritesh169O',
    license: 'CC BY 3.0',
    page: 'https://commons.wikimedia.org/wiki/File:Saputara,_Gujarat,_India_-_panoramio.jpg',
  },
} satisfies Record<string, Photo>;

export type PhotoKey = keyof typeof PHOTOS;

export const CREDITS: Photo[] = Object.values(PHOTOS);

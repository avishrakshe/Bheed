/**
 * Shared Wikimedia helpers for the place imports (scripts/gujarat, mumbai and maharashtra).
 *
 *   Wikidata   coordinates, English and Gujarati names, description, Commons category
 *   Wikipedia  a two-sentence introduction
 *   Commons    up to 6 freely licensed photos per place (the item's image first, then the best of
 *              its Commons category: featured, quality and valued images before the rest), with
 *              the author and licence that must be shown next to them
 *
 * Every request is polite: a descriptive User-Agent, pauses between batches, and backoff on 429.
 */
const UA = 'BheedDataFetcher/1.0 (open-source crowd planner; place import script)';
const PHOTOS_PER_PLACE = 6;
const MIN_WIDTH = 1600;
/** Accepted only for a place that has nothing larger. */
const SMALL_WIDTH = 900;

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function getJson(url, init = {}) {
  for (let attempt = 0; attempt < 6; attempt++) {
    let status = 'network error';
    let retryAfter = 0;
    try {
      const res = await fetch(url, {
        ...init,
        headers: { 'User-Agent': UA, ...init.headers },
        signal: AbortSignal.timeout(90_000),
      });
      const text = await res.text();
      if (res.ok && text.startsWith('{')) return JSON.parse(text);
      status = String(res.status);
      retryAfter = Number(res.headers.get('retry-after')) || 0;
    } catch (error) {
      status = error?.name === 'TimeoutError' ? 'timeout' : String(error?.message ?? error);
    }
    const wait = Math.max(5000 * 2 ** attempt, retryAfter * 1000 + 1000);
    console.warn(`  ${status} from ${new URL(url).host}, retrying in ${wait / 1000}s`);
    await sleep(wait);
  }
  throw new Error(`Gave up on ${url}`);
}

export const slug = (s) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const stripHtml = (s = '') =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

/** English Wikipedia titles to Wikidata ids, following redirects. Missing titles are left out. */
export async function qidsForTitles(titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const json = await getJson(
      'https://en.wikipedia.org/w/api.php?action=query&format=json&prop=pageprops' +
        `&ppprop=wikibase_item&redirects=1&titles=${encodeURIComponent(batch.join('|'))}`,
    );
    const back = new Map(
      [...(json.query.normalized ?? []), ...(json.query.redirects ?? [])].map((r) => [
        r.to,
        r.from,
      ]),
    );
    for (const page of Object.values(json.query.pages ?? {})) {
      const qid = page.pageprops?.wikibase_item;
      if (!qid) continue;
      let title = page.title;
      while (back.has(title)) title = back.get(title);
      out.set(title, qid);
    }
    await sleep(500);
  }
  return out;
}

/** 1. Wikidata: every item, 150 per SPARQL query (a longer one does not fit in a URL). */
export async function wikidata(qids) {
  const byId = new Map();
  for (let i = 0; i < qids.length; i += 150) {
    for (const [id, item] of await wikidataBatch(qids.slice(i, i + 150))) byId.set(id, item);
    await sleep(500);
  }
  return byId;
}

async function wikidataBatch(qids) {
  const q = `SELECT ?item ?en ?gu ?desc ?coord ?img ?cat ?article ?links WHERE {
    VALUES ?item { ${qids.map((id) => `wd:${id}`).join(' ')} }
    OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en) = "en") }
    OPTIONAL { ?item rdfs:label ?gu FILTER(LANG(?gu) = "gu") }
    OPTIONAL { ?item schema:description ?desc FILTER(LANG(?desc) = "en") }
    OPTIONAL { ?item wdt:P625 ?coord }
    OPTIONAL { ?item wdt:P18 ?img }
    OPTIONAL { ?item wdt:P373 ?cat }
    OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> }
    OPTIONAL { ?item wikibase:sitelinks ?links }
  }`;
  const json = await getJson(
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`,
    { headers: { Accept: 'application/sparql-results+json' } },
  );
  const byId = new Map();
  for (const b of json.results.bindings) {
    const id = b.item.value.split('/').pop();
    if (byId.has(id)) continue; // first image / point wins
    const point = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(b.coord?.value ?? '');
    byId.set(id, {
      en: b.en?.value,
      gu: b.gu?.value,
      desc: b.desc?.value,
      lat: point ? Number(point[2]) : null,
      lng: point ? Number(point[1]) : null,
      image: b.img ? decodeURIComponent(b.img.value.split('/').pop()).replace(/_/g, ' ') : null,
      category: b.cat?.value ?? null,
      article: b.article ? decodeURIComponent(b.article.value.split('/wiki/').pop()) : null,
      links: Number(b.links?.value ?? 0),
    });
  }
  return byId;
}

/**
 * 2. Wikipedia: short plain-text introductions, 20 articles per request, keyed by title with spaces
 * (Wikidata's sitelink titles use underscores: look them up with spaces).
 */
export async function extracts(titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 20) {
    const batch = titles.slice(i, i + 20);
    const url =
      'https://en.wikipedia.org/w/api.php?action=query&format=json&prop=extracts&exintro=1' +
      `&explaintext=1&exsentences=2&exlimit=20&redirects=1&titles=${encodeURIComponent(batch.join('|'))}`;
    const json = await getJson(url);
    const redirect = new Map(
      [...(json.query.normalized ?? []), ...(json.query.redirects ?? [])].map((r) => [
        r.to,
        r.from,
      ]),
    );
    for (const page of Object.values(json.query.pages ?? {})) {
      if (!page.extract) continue;
      let title = page.title;
      while (redirect.has(title)) title = redirect.get(title);
      out.set(title.replace(/_/g, ' '), page.extract.replace(/\s+/g, ' ').trim());
    }
    await sleep(700);
  }
  return out;
}

const COMMONS = 'https://commons.wikimedia.org/w/api.php?action=query&format=json';
const AWARDS = [
  'Category:Featured pictures on Wikimedia Commons',
  'Category:Quality images',
  'Category:Valued images',
];
/** File details to ask for, with which of the awards and the given categories each file is in. */
const details = (categories = []) =>
  '&prop=imageinfo|categories&iiprop=url|size|mime|extmetadata&iiurlwidth=1920' +
  '&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl|Credit&cllimit=500' +
  `&clcategories=${encodeURIComponent([...AWARDS, ...categories].join('|'))}`;
const SKIP =
  /\b(map|plans?|logo|sign|board|ticket|diagram|inscription|plaque|poster|panorama|info|constitution)\b|^File:Information/i;
/** Floor plans, notice boards and views of somewhere else whose titles do not say so, seen when checking covers. */
const NOT_THE_PLACE = new Set([
  'Limboji Mata Group of temples, Delmal Gujarat.jpg',
  'Lakshmi Narayana small shrine, Dilmal Group of Temples, Gujarat.jpg',
  'Brahma Shiva Vishnu Temple with Surya statues, Kasara Gujarat.jpg',
  'Sculptured screens from Madhavav, a stepwell in Wadhwan, Gujarat, India.jpg',
  'Tadkeshwar Mahadev Temple, Valsad.jpg',
  'Lighthouse on island - panoramio.jpg',
  'Focus at other end.jpg',
  'Near port - panoramio.jpg',
]);
/** Whether a file is a picture of the place itself; `title` is without "File:". */
export const showsPlace = (title) => !SKIP.test(`File:${title}`) && !NOT_THE_PLACE.has(title);

function photoOf(page) {
  const info = page.imageinfo?.[0];
  if (!info || info.mime !== 'image/jpeg' || info.width < SMALL_WIDTH) return null;
  if (!showsPlace(page.title.replace(/^File:/, ''))) return null;
  const meta = info.extmetadata ?? {};
  const cats = (page.categories ?? []).map((c) => c.title);
  const rank = cats.some((c) => c.includes('Featured'))
    ? 3
    : cats.some((c) => c.includes('Quality'))
      ? 2
      : cats.some((c) => c.includes('Valued'))
        ? 1
        : 0;
  const thumb = info.thumburl ?? info.url;
  const sized = (w) => (info.width > w ? thumb.replace(/\/\d+px-/, `/${w}px-`) : info.url);
  return {
    title: page.title.replace(/^File:/, ''),
    w: info.width,
    h: info.height,
    small: sized(960),
    large: sized(1920),
    // "4K": the 3840 px rendition, or the original when it is smaller than that.
    full: sized(3840),
    author: stripHtml(meta.Artist?.value) || 'Unknown author',
    license: stripHtml(meta.LicenseShortName?.value) || 'See file page',
    licenseUrl: meta.LicenseUrl?.value ?? null,
    page: info.descriptionurl,
    rank,
  };
}

/** Several places share a request: Commons allows only a few a minute. */
const IMAGES_AT_ONCE = 50;
const CATEGORIES_AT_ONCE = 6;

/**
 * 3. Commons: for each Wikidata id, the files picked by hand and the item's own image, then the best files of its category.
 * `onProgress` gets the photos so far after every request, so an interrupted run loses little.
 */
export async function photos(entries, onProgress = () => {}) {
  const found = new Map([...entries.keys()].map((qid) => [qid, []]));
  const best = (qid) =>
    found
      .get(qid)
      .filter((p, _, all) => p.w >= MIN_WIDTH || !all.some((other) => other.w >= MIN_WIDTH))
      .sort((a, b) => b.rank - a.rank || b.w * b.h - a.w * a.h)
      .slice(0, PHOTOS_PER_PLACE)
      .map(({ rank: _rank, ...photo }) => photo);
  const add = (qid, photo) => {
    const list = found.get(qid);
    if (photo && !list.some((f) => f.title === photo.title)) list.push(photo);
  };

  /** One known file per place: [Wikidata id, file name]. */
  const addFiles = async (files) => {
    for (let i = 0; i < files.length; i += IMAGES_AT_ONCE) {
      const batch = files.slice(i, i + IMAGES_AT_ONCE);
      const titles = batch.map(([, file]) => `File:${file}`).join('|');
      const json = await getJson(`${COMMONS}${details()}&titles=${encodeURIComponent(titles)}`);
      const pages = new Map(Object.values(json.query?.pages ?? {}).map((p) => [p.title, p]));
      for (const [qid, file] of batch) {
        const page = pages.get(`File:${file}`);
        const photo = page ? photoOf(page) : null;
        add(qid, photo && { ...photo, rank: 10 });
      }
      await sleep(1000);
    }
  };
  await addFiles(
    [...entries].flatMap(([qid, e]) =>
      [...(e.images ?? []), e.image].filter(Boolean).map((file) => [qid, file]),
    ),
  );

  onProgress(
    new Map(
      [...entries.keys()].filter((qid) => entries.get(qid).images).map((qid) => [qid, best(qid)]),
    ),
  );

  const withCategory = [...entries].filter(([, e]) => e.category);
  for (let i = 0; i < withCategory.length; i += CATEGORIES_AT_ONCE) {
    const batch = withCategory.slice(i, i + CATEGORIES_AT_ONCE);
    const search = `filetype:bitmap incategory:"${batch.map(([, e]) => e.category).join('|')}"`;
    const json = await getJson(
      `${COMMONS}${details(batch.map(([, e]) => `Category:${e.category}`))}` +
        `&generator=search&gsrnamespace=6&gsrlimit=50&gsrsearch=${encodeURIComponent(search)}`,
    );
    for (const page of Object.values(json.query?.pages ?? {})) {
      const cats = new Set((page.categories ?? []).map((c) => c.title));
      const photo = photoOf(page);
      for (const [qid, e] of batch) if (cats.has(`Category:${e.category}`)) add(qid, photo);
    }
    const done = Math.min(i + CATEGORIES_AT_ONCE, withCategory.length);
    console.log(`  Commons categories: ${done} of ${withCategory.length}`);
    onProgress(new Map(batch.map(([qid]) => [qid, best(qid)])));
    await sleep(1000);
  }

  // Still nothing: the picture its Wikipedia article opens with, when that is on Commons.
  const bare = [...entries].filter(([qid, e]) => found.get(qid).length === 0 && e.article);
  const pictures = await articlePictures(bare.map(([, e]) => e.article.replace(/_/g, ' ')));
  await addFiles(
    bare
      .map(([qid, e]) => [qid, pictures.get(e.article.replace(/_/g, ' '))])
      .filter(([, file]) => file),
  );
  return new Map([...entries.keys()].map((qid) => [qid, best(qid)]));
}

/** File names of the freely licensed pictures that lead Wikipedia articles, by title. */
async function articlePictures(titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 50) {
    const json = await getJson(
      'https://en.wikipedia.org/w/api.php?action=query&format=json&prop=pageimages&piprop=name' +
        `&pilicense=free&pilimit=50&titles=${encodeURIComponent(titles.slice(i, i + 50).join('|'))}`,
    );
    for (const page of Object.values(json.query.pages ?? {})) {
      if (page.pageimage) out.set(page.title, page.pageimage.replace(/_/g, ' '));
    }
    await sleep(1000);
  }
  return out;
}

/** The Wikipedia link for an article title. */
export const wikipediaUrl = (article) =>
  `https://en.wikipedia.org/wiki/${encodeURIComponent(article.replace(/ /g, '_'))}`;

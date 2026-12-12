#!/usr/bin/env node
/**
 * Builds packages/data/src/gujarat.generated.json from scripts/gujarat/catalogue.mjs.
 *
 *   Wikidata   coordinates, English and Gujarati names, description, Commons category
 *   Wikipedia  a two-sentence introduction
 *   Commons    up to 6 freely licensed photos per place (the item's image first, then the best of
 *              its Commons category: featured, quality and valued images before the rest), with
 *              the author and licence that must be shown next to them
 *
 * Run: node scripts/gujarat/fetch.mjs   (about 5 minutes; it is polite to the Wikimedia APIs)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATALOGUE } from './catalogue.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(REPO, 'packages/data/src/gujarat.generated.json');
/** Photos already fetched, so a rate-limited run can be resumed. Not committed. */
const CACHE = join(REPO, 'scripts/gujarat/.photo-cache.json');
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
const UA = 'BheedDataFetcher/1.0 (open-source crowd planner; place import script)';
const PHOTOS_PER_PLACE = 6;
const MIN_WIDTH = 1600;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, init = {}) {
  for (let attempt = 0; attempt < 6; attempt++) {
    let status = 'network error';
    try {
      const res = await fetch(url, {
        ...init,
        headers: { 'User-Agent': UA, ...init.headers },
        signal: AbortSignal.timeout(90_000),
      });
      const text = await res.text();
      if (res.ok && text.startsWith('{')) return JSON.parse(text);
      status = String(res.status);
    } catch (error) {
      status = error?.name === 'TimeoutError' ? 'timeout' : String(error?.message ?? error);
    }
    const wait = 5000 * 2 ** attempt;
    console.warn(`  ${status} from ${new URL(url).host}, retrying in ${wait / 1000}s`);
    await sleep(wait);
  }
  throw new Error(`Gave up on ${url}`);
}

const slug = (s) =>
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

/** 1. Wikidata: one SPARQL query for every item. */
async function wikidata(qids) {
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

/** 2. Wikipedia: short plain-text introductions, 20 articles per request. */
async function extracts(titles) {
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
const II =
  '&prop=imageinfo|categories&iiprop=url|size|mime|extmetadata&iiurlwidth=1920' +
  '&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl|Credit' +
  '&clcategories=' +
  encodeURIComponent(
    'Category:Featured pictures on Wikimedia Commons|Category:Quality images|Category:Valued images',
  );
const SKIP = /\b(map|plan|logo|sign|board|ticket|diagram|inscription|plaque|poster|panorama)\b/i;

function photoOf(page) {
  const info = page.imageinfo?.[0];
  if (!info || info.mime !== 'image/jpeg' || info.width < MIN_WIDTH) return null;
  if (SKIP.test(page.title)) return null;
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

/** 3. Commons: the item's own image, then the best files of its category. */
async function photos(entry) {
  const found = [];
  if (entry.image) {
    const json = await getJson(
      `${COMMONS}${II}&titles=${encodeURIComponent(`File:${entry.image}`)}`,
    );
    for (const page of Object.values(json.query?.pages ?? {})) {
      const p = photoOf(page);
      if (p) found.push({ ...p, rank: 10 });
    }
    await sleep(500);
  }
  if (entry.category) {
    const json = await getJson(
      `${COMMONS}${II}&generator=categorymembers&gcmtype=file&gcmlimit=60` +
        `&gcmtitle=${encodeURIComponent(`Category:${entry.category}`)}`,
    );
    for (const page of Object.values(json.query?.pages ?? {})) {
      const p = photoOf(page);
      if (p && !found.some((f) => f.title === p.title)) found.push(p);
    }
    await sleep(700);
  }
  return found
    .sort((a, b) => b.rank - a.rank || b.w * b.h - a.w * a.h)
    .slice(0, PHOTOS_PER_PLACE)
    .map(({ rank: _rank, ...photo }) => photo);
}

async function main() {
  const qids = [...new Set(CATALOGUE.map(([id]) => id))];
  console.log(`Wikidata: ${qids.length} items`);
  const wd = await wikidata(qids);
  const articles = [...wd.values()].map((e) => e.article).filter(Boolean);
  console.log(`Wikipedia: ${articles.length} introductions`);
  const intro = await extracts(articles);

  const places = [];
  const ids = new Set();
  for (const [qid, kind, cityId, flags = '', overrides = {}] of CATALOGUE) {
    const entry = wd.get(qid);
    if (!entry) {
      console.warn(`  ${qid}: not found on Wikidata, skipped`);
      continue;
    }
    const name = overrides.name ?? entry.en ?? qid;
    const lat = overrides.lat ?? entry.lat;
    const lng = overrides.lng ?? entry.lng;
    if (lat === null || lng === null) {
      console.warn(`  ${name}: no coordinates, skipped`);
      continue;
    }
    let id = slug(name);
    if (ids.has(id)) id = `${id}-${qid.toLowerCase()}`;
    ids.add(id);
    process.stdout.write(`  ${name} ... `);
    let pics = cache[qid];
    if (!pics) {
      try {
        pics = await photos(entry);
        cache[qid] = pics;
        writeFileSync(CACHE, JSON.stringify(cache));
      } catch (error) {
        console.warn(`  ${name}: photos failed (${error.message}); run again to retry`);
        pics = [];
      }
    }
    console.log(`${pics.length} photos`);
    places.push({
      id,
      qid,
      name,
      nameGu: entry.gu ?? null,
      kind,
      cityId,
      hidden: flags.includes('hidden'),
      lat: Math.round(lat * 1e5) / 1e5,
      lng: Math.round(lng * 1e5) / 1e5,
      popularity: entry.links,
      description: entry.desc ?? null,
      summary: entry.article ? (intro.get(entry.article) ?? null) : null,
      wikipedia: entry.article
        ? `https://en.wikipedia.org/wiki/${encodeURIComponent(entry.article.replace(/ /g, '_'))}`
        : null,
      photos: pics,
    });
  }

  writeFileSync(
    OUT,
    `${JSON.stringify({ source: 'Wikidata, Wikipedia and Wikimedia Commons', places }, null, 1)}\n`,
  );
  const withPhotos = places.filter((p) => p.photos.length > 0).length;
  console.log(`\nWrote ${places.length} places (${withPhotos} with photos) to ${OUT}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

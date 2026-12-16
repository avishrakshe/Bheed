#!/usr/bin/env node
/**
 * Builds packages/data/src/mumbai.generated.json from scripts/mumbai/catalogue.mjs: each Wikipedia
 * article is resolved to its Wikidata item, then gets a point, an introduction and Commons photos
 * (helpers in scripts/lib/wikimedia.mjs).
 *
 * Run: node scripts/mumbai/fetch.mjs   (a few minutes; it is polite to the Wikimedia APIs)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extracts, photos, qidsForTitles, wikidata, wikipediaUrl } from '../lib/wikimedia.mjs';
import { CATALOGUE } from './catalogue.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(REPO, 'packages/data/src/mumbai.generated.json');
/** Photos already fetched, so a rate-limited run can be resumed. Not committed. */
const CACHE = join(REPO, 'scripts/mumbai/.photo-cache.json');
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};

async function main() {
  const titles = [...new Set(CATALOGUE.map(([, title]) => title))];
  console.log(`Wikipedia: ${titles.length} articles`);
  const qidOf = await qidsForTitles(titles);
  const missing = titles.filter((t) => !qidOf.has(t));
  if (missing.length > 0) throw new Error(`No Wikidata item for: ${missing.join(', ')}`);

  const wd = await wikidata([...new Set(qidOf.values())]);
  const articles = [...wd.values()].map((e) => e.article).filter(Boolean);
  console.log(`Wikipedia: ${articles.length} introductions`);
  const intro = await extracts(articles);

  const places = [];
  const ids = new Set();
  for (const [id, title, kind, flags = '', overrides = {}] of CATALOGUE) {
    if (ids.has(id)) throw new Error(`Duplicate id ${id}`);
    ids.add(id);
    const qid = qidOf.get(title);
    const entry = wd.get(qid);
    if (!entry) throw new Error(`${title} (${qid}): not found on Wikidata`);
    const name = overrides.name ?? entry.en ?? title;
    const lat = overrides.lat ?? entry.lat;
    const lng = overrides.lng ?? entry.lng;
    if (lat === null || lng === null) throw new Error(`${name}: no coordinates`);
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
      cityId: 'mumbai',
      hidden: flags.includes('hidden'),
      lat: Math.round(lat * 1e5) / 1e5,
      lng: Math.round(lng * 1e5) / 1e5,
      popularity: entry.links,
      description: entry.desc ?? null,
      summary: entry.article ? (intro.get(entry.article.replace(/_/g, ' ')) ?? null) : null,
      wikipedia: entry.article ? wikipediaUrl(entry.article) : null,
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

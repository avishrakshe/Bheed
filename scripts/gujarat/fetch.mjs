#!/usr/bin/env node
/**
 * Builds packages/data/src/gujarat.generated.json from scripts/gujarat/catalogue.mjs, with the
 * Wikidata, Wikipedia and Commons helpers in scripts/lib/wikimedia.mjs.
 *
 * Run: node scripts/gujarat/fetch.mjs   (about 5 minutes; it is polite to the Wikimedia APIs)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extracts, photos, slug, wikidata, wikipediaUrl } from '../lib/wikimedia.mjs';
import { CATALOGUE } from './catalogue.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(REPO, 'packages/data/src/gujarat.generated.json');
/** Photos already fetched, so a rate-limited run can be resumed. Not committed. */
const CACHE = join(REPO, 'scripts/gujarat/.photo-cache.json');
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};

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

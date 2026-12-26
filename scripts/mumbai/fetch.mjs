#!/usr/bin/env node
/**
 * Builds packages/data/src/mumbai.generated.json from scripts/mumbai/catalogue.mjs, with the shared
 * importer in scripts/lib/places.mjs. Wikipedia titles are resolved to Wikidata items first.
 *
 * Run: node scripts/mumbai/fetch.mjs   (a few minutes; it is polite to the Wikimedia APIs)
 */
import { join } from 'node:path';
import { buildPlaces } from '../lib/places.mjs';
import { qidsForTitles } from '../lib/wikimedia.mjs';
import { CATALOGUE } from './catalogue.mjs';

const isQid = (source) => /^Q\d+$/.test(source);

const titles = [...new Set(CATALOGUE.map(([, source]) => source).filter((s) => !isQid(s)))];
const qidOf = await qidsForTitles(titles);
const missing = titles.filter((t) => !qidOf.has(t));
if (missing.length > 0) throw new Error(`No Wikidata item for: ${missing.join(', ')}`);

await buildPlaces({
  rows: CATALOGUE.map(([id, source, kind, flags = '', overrides = {}]) => ({
    id,
    qid: isQid(source) ? source : qidOf.get(source),
    kind,
    cityId: 'mumbai',
    hidden: flags.includes('hidden'),
    overrides,
  })),
  out: join(import.meta.dirname, '../../packages/data/src/mumbai.generated.json'),
  cache: join(import.meta.dirname, '.photo-cache.json'),
});

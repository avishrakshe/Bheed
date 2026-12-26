#!/usr/bin/env node
/**
 * Builds packages/data/src/gujarat.generated.json from scripts/gujarat/catalogue.mjs, with the
 * shared importer in scripts/lib/places.mjs.
 *
 * Run: node scripts/gujarat/fetch.mjs   (a few minutes; it is polite to the Wikimedia APIs)
 */
import { join } from 'node:path';
import { buildPlaces } from '../lib/places.mjs';
import { CATALOGUE } from './catalogue.mjs';
import { INTRODUCTIONS } from './introductions.mjs';

await buildPlaces({
  rows: CATALOGUE.map(([qid, kind, cityId, flags = '', overrides = {}]) => ({
    qid,
    kind,
    cityId,
    hidden: flags.includes('hidden'),
    overrides,
  })),
  introductions: INTRODUCTIONS,
  out: join(import.meta.dirname, '../../packages/data/src/gujarat.generated.json'),
  cache: join(import.meta.dirname, '.photo-cache.json'),
});

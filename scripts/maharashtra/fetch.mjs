#!/usr/bin/env node
/**
 * Builds packages/data/src/maharashtra.generated.json from scripts/maharashtra/catalogue.mjs, with
 * the shared importer in scripts/lib/places.mjs.
 *
 * Run: node scripts/maharashtra/fetch.mjs   (up to an hour the first time; it is polite to the
 * Wikimedia APIs and keeps the photos it has, so an interrupted run carries on where it stopped)
 */
import { join } from 'node:path';
import { buildPlaces } from '../lib/places.mjs';
import { CATALOGUE } from './catalogue.mjs';

await buildPlaces({
  rows: Object.entries(CATALOGUE).flatMap(([cityId, places]) =>
    places.map(([id, qid, name, kind, flags = '', overrides = {}]) => ({
      id,
      qid,
      kind,
      cityId,
      hidden: flags.includes('hidden'),
      overrides: { name, ...overrides },
    })),
  ),
  out: join(import.meta.dirname, '../../packages/data/src/maharashtra.generated.json'),
  cache: join(import.meta.dirname, '.photo-cache.json'),
});

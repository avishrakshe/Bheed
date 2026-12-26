/**
 * The place import shared by scripts/gujarat, mumbai and maharashtra: Wikidata items in, a generated
 * JSON file out, with a point, an introduction and credited Commons photos for each place.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { extracts, photos, showsPlace, slug, wikidata, wikipediaUrl } from './wikimedia.mjs';

const readJson = (file, fallback) =>
  existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback;
const round5 = (x) => Math.round(x * 1e5) / 1e5;

/**
 * Photos already fetched, by Wikidata id: the last output, then the cache of an interrupted run.
 * A place without photos is left out, so the next run tries it again.
 */
function knownPhotos(out, cacheFile) {
  const known = {};
  for (const p of readJson(out, { places: [] }).places) {
    if (p.photos.length > 0) known[p.qid] = p.photos;
  }
  // A cached file ruled out since then leaves its place without a photo: look again.
  return Object.fromEntries(
    Object.entries({ ...known, ...readJson(cacheFile, {}) }).filter(([, pics]) =>
      pics.some((photo) => showsPlace(photo.title)),
    ),
  );
}

/**
 * @param {object} options
 * @param {{ qid: string, id?: string, kind: string, cityId: string | null, hidden: boolean,
 *           overrides: { name?: string, lat?: number, lng?: number, images?: string[] } }[]}
 *        options.rows
 *        places in output order; `id` defaults to a slug of the name
 * @param {Record<string, string>} [options.introductions]  our own words, by Wikidata id, for places
 *        without an English Wikipedia article
 * @param {string} options.out    generated JSON file
 * @param {string} options.cache  photo cache that lets a rate-limited run resume (not committed)
 */
export async function buildPlaces({ rows, out, cache: cacheFile, introductions = {} }) {
  const cache = knownPhotos(out, cacheFile);
  const qids = [...new Set(rows.map((r) => r.qid))];
  console.log(`Wikidata: ${qids.length} items`);
  const wd = await wikidata(qids);
  for (const { qid, overrides } of rows) {
    if (overrides.images && wd.has(qid)) wd.get(qid).images = overrides.images;
  }
  const articles = [...wd.values()].map((e) => e.article).filter(Boolean);
  console.log(`Wikipedia: ${articles.length} introductions`);
  const intro = await extracts(articles);

  const missing = new Map([...wd].filter(([qid]) => !cache[qid]));
  console.log(`Commons: photos for ${missing.size} places`);
  const save = (pics) => {
    for (const [qid, list] of pics) if (list.length > 0) cache[qid] = list;
    writeFileSync(cacheFile, JSON.stringify(cache));
  };
  try {
    save(await photos(missing, save));
  } catch (error) {
    console.warn(`  photos stopped (${error.message}); run again for the rest`);
  }

  const places = [];
  const ids = new Set();
  for (const { qid, id: fixedId, kind, cityId, hidden, overrides } of rows) {
    const entry = wd.get(qid);
    const name = overrides.name ?? entry?.en ?? qid;
    const lat = overrides.lat ?? entry?.lat ?? null;
    const lng = overrides.lng ?? entry?.lng ?? null;
    if (!entry || lat === null || lng === null) {
      console.warn(`  ${name}: ${entry ? 'no coordinates' : 'not on Wikidata'}, skipped`);
      continue;
    }
    if (fixedId && ids.has(fixedId)) throw new Error(`Duplicate id ${fixedId}`);
    let id = fixedId ?? slug(name);
    if (ids.has(id)) id = `${id}-${qid.toLowerCase()}`;
    ids.add(id);

    places.push({
      id,
      qid,
      name,
      nameGu: entry.gu ?? null,
      kind,
      cityId,
      hidden,
      lat: round5(lat),
      lng: round5(lng),
      popularity: entry.links,
      description: entry.desc ?? null,
      summary:
        (entry.article && intro.get(entry.article.replace(/_/g, ' '))) ||
        (introductions[qid] ?? null),
      wikipedia: entry.article ? wikipediaUrl(entry.article) : null,
      photos: (cache[qid] ?? []).filter((photo) => showsPlace(photo.title)),
    });
  }

  writeFileSync(
    out,
    `${JSON.stringify({ source: 'Wikidata, Wikipedia and Wikimedia Commons', places }, null, 1)}\n`,
  );
  const count = (test) => places.filter(test).length;
  console.log(
    `\nWrote ${places.length} places to ${out}: ${count((p) => p.photos.length > 0)} with photos, ` +
      `${count((p) => p.summary)} with an introduction, ${count((p) => p.hidden)} hidden gems`,
  );
}

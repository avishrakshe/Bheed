/**
 * Captures real Bheed output for the website's static previews, so the site never shows a
 * crowd number that Bheed did not produce:
 *
 *   - forecasts.json: each place's hourly crowd forecast for one day
 *   - example.json:   one real planner answer (Andheri to CSMT)
 *
 * Run it against a running API (pnpm dev starts one on :8787):
 *
 *   node scripts/site-data.mjs [YYYY-MM-DD] [api-url]
 *
 * The date defaults to the next Sunday. The files are written to src/components/site/data.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'src', 'components', 'site', 'data');

function nextSunday() {
  // Dates are IST days.
  const now = new Date(Date.now() + 5.5 * 3600 * 1000);
  const add = (7 - now.getUTCDay()) % 7 || 7;
  return new Date(now.getTime() + add * 86400 * 1000).toISOString().slice(0, 10);
}

const date = process.argv[2] ?? nextSunday();
const api = (process.argv[3] ?? process.env.BHEED_API ?? 'http://localhost:8787').replace(
  /\/$/,
  '',
);

/** Every place the website draws a crowd-by-hour strip for. */
const PLACES = [
  'marine-drive',
  'rani-ki-vav',
  'gateway-of-india',
  'adalaj-stepwell',
  'statue-of-unity',
  'somnath-temple',
  'dwarakadhish-temple',
  'andheri-station',
  'csmt-station',
];

async function get(path) {
  const res = await fetch(`${api}${path}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

async function post(path, body) {
  const res = await fetch(`${api}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

const places = {};
for (const id of PLACES) {
  const f = await get(`/forecast/?id=${encodeURIComponent(id)}&date=${date}`);
  if (f.slots.length !== 48 || !f.slots[0].slot.endsWith('T00:00')) {
    throw new Error(`${id}: expected 48 half-hour slots from midnight`);
  }
  // The 48 half-hour slots from midnight, as published: occupancy 0-1 and Bheed's level.
  places[id] = {
    name: f.name,
    occ: f.slots.map((s) => s.occ),
    level: f.slots.map((s) => s.level),
  };
}

// The example trip: Andheri to CSMT on the Monday after, wanting to leave in the morning rush.
const tripDate = new Date(Date.parse(`${date}T12:00:00Z`) + 86400 * 1000)
  .toISOString()
  .slice(0, 10);
const TRIP = { from: 'Andheri', to: 'csmt-station', desired: '09:30', flexMins: 120 };

// A fixed anonymous id: this is a demo request, not a person.
const journey = await post('/journey/', {
  deviceId: '00000000-0000-4000-8000-00000000b11d',
  cityId: 'mumbai',
  origin: { lat: 19.1197, lng: 72.8464 },
  destinationId: TRIP.to,
  desired: `${tripDate}T${TRIP.desired}`,
  flexMins: TRIP.flexMins,
});
const destDay = await get(`/forecast/?id=${TRIP.to}&date=${tripDate}`);

const { destination, suggestion, lessCrowdedPct, modes } = journey;
if (!suggestion) throw new Error('The planner had no suggestion for the example trip.');
const example = {
  date: tripDate,
  from: TRIP.from,
  desired: TRIP.desired,
  destination: {
    id: destination.id,
    name: destination.name,
    atDesired: destination.atDesired,
    onArrival: destination.onArrival,
    occ: destDay.slots.map((s) => s.occ),
    level: destDay.slots.map((s) => s.level),
  },
  suggestion,
  lessCrowdedPct,
  modes: modes.map((m) => ({
    mode: m.mode,
    totalMins: m.totalMins,
    originLevel: m.originLevel,
    destinationCrowd: m.destinationCrowd,
  })),
};

// The capture day in India.
const capturedAt = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
/** Pretty, but with each array of numbers or levels on one line. */
const pretty = (value) =>
  `${JSON.stringify(value, null, 2).replace(/\[\s+([^[\]{}]*?)\s+\]/g, (_, inner) => `[${inner.replace(/\s*\n\s*/g, ' ')}]`)}\n`;
await mkdir(out, { recursive: true });
await writeFile(join(out, 'forecasts.json'), pretty({ date, capturedAt, places }));
await writeFile(join(out, 'example.json'), pretty({ capturedAt, ...example }));
console.log(`Saved forecasts for ${PLACES.length} places and one planner answer for ${date}.`);

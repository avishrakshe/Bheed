// Serves MapLibre as plain static files: public/maplibre/maplibre-gl.js and its web worker.
//
// The crowd map loads MapLibre at runtime with a native import() instead of bundling it. Under
// webpack, MapLibre cannot locate its worker (import.meta.url becomes a file:// path) and the
// worker URL set from the app did not reach the instance that starts the workers, so the map
// stayed blank. Loaded natively, MapLibre has a real http(s) URL, one instance, and its worker next
// to it. This works the same on the website and inside the Android app. Runs before dev and build.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(web, 'package.json'));
const dist = join(dirname(require.resolve('maplibre-gl/package.json')), 'dist');
const out = join(web, 'public', 'maplibre');
mkdirSync(out, { recursive: true });
// .js names: Android's WebView does not know the .mjs type and would refuse to run the modules.
copyFileSync(join(dist, 'maplibre-gl.mjs'), join(out, 'maplibre-gl.js'));
copyFileSync(join(dist, 'maplibre-gl-worker.mjs'), join(out, 'maplibre-gl-worker.js'));
console.log('MapLibre copied to public/maplibre/');

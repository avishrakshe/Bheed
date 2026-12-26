/**
 * Local development server: the real API router on an in-memory store.
 *   pnpm dev:api   →   http://localhost:8787
 */
import { createServer } from 'node:http';
import { createApp } from './app';
import { reelsFromEnv } from './instagram';
import { liveRoadsFromEnv } from './liveRoads';
import { jsonLogger } from './log';
import { createService } from './service';
import { MemoryStore } from './store/memory';
import { typicalTraffic } from './traffic';
import { refreshWeather } from './weather';

const PORT = Number(process.env.PORT ?? 8787);
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const now = () => new Date();
const log = jsonLogger({ service: 'bheed-api-local' });
const store = new MemoryStore(now);
const reels = reelsFromEnv(process.env, { store, log, now });
const app = createApp(
  createService({
    store,
    traffic: typicalTraffic,
    now,
    reels,
    liveRoads: liveRoadsFromEnv(process.env, { store, log, now }),
    analyticsKey: process.env.ANALYTICS_KEY?.trim() || undefined,
  }),
  log,
);

const server = createServer(async (req, res) => {
  const origin = req.headers.origin ?? '';
  if (LOCAL_ORIGIN.test(origin)) {
    res.setHeader('access-control-allow-origin', origin);
    res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS');
    res.setHeader('access-control-allow-headers', 'content-type');
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204).end();
    return;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const response = await app({
    method: req.method ?? 'GET',
    path: url.pathname,
    query: Object.fromEntries(url.searchParams),
    body: chunks.length ? Buffer.concat(chunks).toString('utf8') : null,
  });
  res.writeHead(response.status, response.headers).end(JSON.stringify(response.body));
});

server.listen(PORT, () => {
  log.info('listening', { url: `http://localhost:${PORT}` });
  refreshWeather(store, log, now).catch((error: unknown) =>
    log.warn('weather_skipped', { error: String(error) }),
  );
});

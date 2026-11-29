import { describe, expect, it } from 'vitest';
import { createVercelApi } from '../src/vercel';

const handle = createVercelApi({ env: {}, background: () => undefined });
const BASE = 'https://bheed.example/api';
const DEVICE = '33333333-3333-4333-8333-333333333333';

describe('Vercel handler', () => {
  it('serves routes under /api, with or without a trailing slash', async () => {
    for (const path of ['/cities', '/cities/']) {
      const response = await handle(new Request(`${BASE}${path}`));
      expect(response.status).toBe(200);
      const body = (await response.json()) as { cities: { id: string }[] };
      expect(body.cities.some((c) => c.id === 'mumbai')).toBe(true);
    }
  });

  it('sends the same CORS headers to every caller, so CDN-cached copies work in the app', async () => {
    const plain = await handle(new Request(`${BASE}/cities/`));
    const fromApp = await handle(
      new Request(`${BASE}/cities/`, { headers: { origin: 'https://localhost' } }),
    );
    for (const response of [plain, fromApp]) {
      expect(response.headers.get('access-control-allow-origin')).toBe('*');
    }
  });

  it('answers preflights', async () => {
    const response = await handle(
      new Request(`${BASE}/journey/`, {
        method: 'OPTIONS',
        headers: { origin: 'https://localhost', 'access-control-request-method': 'POST' },
      }),
    );
    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-methods')).toContain('POST');
    expect(response.headers.get('access-control-allow-headers')).toContain('content-type');
  });

  it('reads POST bodies and returns API errors as JSON', async () => {
    const report = (level: string) =>
      handle(
        new Request(`${BASE}/report/`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ deviceId: DEVICE, id: 'juhu-beach', level }),
        }),
      );
    expect((await report('standing')).status).toBe(200);
    const again = await report('standing');
    expect(again.status).toBe(409);
    expect(((await again.json()) as { error: { code: string } }).error.code).toBe(
      'already_reported',
    );
    expect((await handle(new Request(`${BASE}/nope/`))).status).toBe(404);
  });
});

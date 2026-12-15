import type { ZodType } from 'zod';
import { fromZod, HttpError } from './errors';
import type { Logger } from './log';
import {
  analyticsQuery,
  forecastQuery,
  hiddenQuery,
  journeyBody,
  mapQuery,
  placeQuery,
  placesQuery,
  planBody,
  reelsQuery,
  reportBody,
  viewBody,
} from './schemas';
import type { Service } from './service';

export interface ApiRequest {
  method: string;
  path: string;
  query: Record<string, string | undefined>;
  body: string | null;
  requestId?: string;
}

export interface ApiResponse {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

const POST_LIMIT_PER_MINUTE = 30;

function parse<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw fromZod(result.error);
  return result.data;
}

function json(body: string | null): unknown {
  if (!body) throw new HttpError(400, 'invalid_json', 'Expected a JSON body.');
  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, 'invalid_json', 'The body is not valid JSON.');
  }
}

type Route = (req: ApiRequest) => Promise<{ body: unknown; cache: string }>;

/** Framework-free router shared by the Lambda handler, the local dev server and the tests. */
export function createApp(service: Service, log: Logger) {
  const NO_STORE = 'no-store';
  const post =
    <T extends { deviceId: string }>(
      schema: ZodType<T>,
      run: (body: T) => Promise<unknown>,
    ): Route =>
    async (req) => {
      const body = parse(schema, json(req.body));
      await service.checkRate(body.deviceId, POST_LIMIT_PER_MINUTE);
      return { body: await run(body), cache: NO_STORE };
    };

  const routes: Record<string, Route> = {
    'GET /cities': async () => ({ body: service.cities(), cache: 'public, max-age=3600' }),
    'GET /places': async (req) => ({
      body: service.places(parse(placesQuery, req.query).cityId),
      cache: 'public, max-age=3600',
    }),
    'GET /forecast': async (req) => {
      const { id, date } = parse(forecastQuery, req.query);
      return { body: await service.forecastDay(id, date), cache: 'public, max-age=60' };
    },
    'GET /stats': async () => ({ body: await service.stats(), cache: 'public, max-age=30' }),
    'GET /map': async (req) => {
      const { cityId, hours } = parse(mapQuery, req.query);
      return { body: await service.cityMap(cityId, hours), cache: 'public, max-age=60' };
    },
    'GET /place': async (req) => ({
      body: service.placeDetail(parse(placeQuery, req.query).id),
      cache: 'public, max-age=3600',
    }),
    'GET /hidden': async (req) => ({
      body: service.hiddenSpots(parse(hiddenQuery, req.query).cityId),
      cache: 'public, max-age=3600',
    }),
    'GET /reels': async (req) => ({
      body: await service.instagram(parse(reelsQuery, req.query).tag),
      cache: 'public, max-age=900',
    }),
    'POST /journey': post(journeyBody, service.journey),
    'POST /report': post(reportBody, service.report),
    'POST /plan': post(planBody, service.plan),
    // Page views have their own per-minute allowance, so browsing never uses up the one for plans.
    'POST /view': async (req) => ({
      body: await service.view(parse(viewBody, json(req.body))),
      cache: NO_STORE,
    }),
    'GET /analytics': async (req) => {
      const { key, days } = parse(analyticsQuery, req.query);
      return { body: await service.analytics(key, days), cache: NO_STORE };
    },
  };

  return async function handle(req: ApiRequest): Promise<ApiResponse> {
    const started = Date.now();
    const key = `${req.method.toUpperCase()} ${req.path.replace(/\/+$/, '') || '/'}`;
    let status = 200;
    let body: unknown;
    let cache = NO_STORE;
    try {
      const route = routes[key];
      if (!route) throw new HttpError(404, 'not_found', `No route for ${key}.`);
      ({ body, cache } = await route(req));
    } catch (error) {
      if (error instanceof HttpError) {
        status = error.status;
        body = { error: { code: error.code, message: error.message, details: error.details } };
      } else {
        status = 500;
        body = { error: { code: 'internal', message: 'Something went wrong on our side.' } };
        log.error('unhandled', {
          route: key,
          error: error instanceof Error ? error.stack : String(error),
        });
      }
    }
    log.info('request', { route: key, status, ms: Date.now() - started, requestId: req.requestId });
    return {
      status,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': status === 200 ? cache : NO_STORE,
      },
      body,
    };
  };
}

import type {
  AnalyticsResponse,
  CitiesResponse,
  ErrorResponse,
  ForecastResponse,
  HiddenResponse,
  JourneyResponse,
  MapResponse,
  PlaceResponse,
  PlacesResponse,
  PlanResponse,
  ReelsResponse,
  ReportResponse,
  Stats,
} from '@bheed/api/types';
import type { LatLng, Mode, ReportLevel } from '@bheed/core';

export type {
  AnalyticsResponse,
  PlatformAnalytics,
  CitiesResponse,
  ForecastResponse,
  HiddenResponse,
  JourneyResponse,
  MapResponse,
  Photo,
  PlaceResponse,
  PlacesResponse,
  Reel,
  ReelsResponse,
  Stats,
} from '@bheed/api/types';
export type { OptionView, SlotView } from '@bheed/api/types';

// Same-origin /api on the website; the Android build sets the deployed URL explicitly.
const BASE_URL = (process.env.NEXT_PUBLIC_API_URL || '/api').replace(/\/+$/, '');
// Generous: slow mobile data (and a cold function) can take well over 10 s.
const TIMEOUT_MS = 20_000;

/** A failed API call, with the server's machine-readable code when there is one. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export const apiConfigured = BASE_URL.length > 0;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!apiConfigured)
    throw new ApiError('not_configured', 'The live API is not connected to this build.', 0);
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', ...init?.headers },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiError('network', 'Could not reach Bheed. Check your connection and try again.', 0);
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body as ErrorResponse | null)?.error;
    throw new ApiError(
      error?.code ?? 'http_error',
      error?.message ?? `Request failed (${response.status}).`,
      response.status,
    );
  }
  return body as T;
}

const post = <T>(path: string, body: unknown): Promise<T> =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const api = {
  cities: () => request<CitiesResponse>('/cities/'),
  places: (cityId: string) =>
    request<PlacesResponse>(`/places/?cityId=${encodeURIComponent(cityId)}`),
  forecast: (id: string, date: string) =>
    request<ForecastResponse>(
      `/forecast/?id=${encodeURIComponent(id)}&date=${encodeURIComponent(date)}`,
    ),
  stats: () => request<Stats>('/stats/'),
  place: (id: string) => request<PlaceResponse>(`/place/?id=${encodeURIComponent(id)}`),
  hidden: (cityId?: string) =>
    request<HiddenResponse>(cityId ? `/hidden/?cityId=${encodeURIComponent(cityId)}` : '/hidden/'),
  reels: (tag: string) => request<ReelsResponse>(`/reels/?tag=${encodeURIComponent(tag)}`),
  map: (cityId: string, hours = 12) =>
    request<MapResponse>(`/map/?cityId=${encodeURIComponent(cityId)}&hours=${hours}`),
  journey: (body: {
    deviceId: string;
    cityId: string;
    origin: LatLng;
    destinationId: string;
    desired: string;
    flexMins: number;
    modes?: Mode[];
  }) => post<JourneyResponse>('/journey/', body),
  report: (body: { deviceId: string; id: string; level: ReportLevel }) =>
    post<ReportResponse>('/report/', body),
  plan: (body: { deviceId: string; id: string; slot: string }) =>
    post<PlanResponse>('/plan/', body),
  analytics: (key: string, days: number) =>
    request<AnalyticsResponse>(`/analytics/?key=${encodeURIComponent(key)}&days=${days}`, {
      cache: 'no-store',
    }),
};

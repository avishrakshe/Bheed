/** Response types for API clients (type-only; no runtime code is exported from here). */
import type { Service } from './service';

export type { OptionView, SlotView } from './service';
export type { Stats } from './store/types';

export type CitiesResponse = ReturnType<Service['cities']>;
export type PlacesResponse = ReturnType<Service['places']>;
export type ForecastResponse = Awaited<ReturnType<Service['forecastDay']>>;
export type MapResponse = Awaited<ReturnType<Service['cityMap']>>;
export type JourneyResponse = Awaited<ReturnType<Service['journey']>>;
export type ReportResponse = Awaited<ReturnType<Service['report']>>;
export type PlanResponse = Awaited<ReturnType<Service['plan']>>;
export type PlaceResponse = ReturnType<Service['placeDetail']>;
export type HiddenResponse = ReturnType<Service['hiddenSpots']>;
export type ReelsResponse = Awaited<ReturnType<Service['instagram']>>;
export type AnalyticsResponse = Awaited<ReturnType<Service['analytics']>>;
export type PlatformAnalytics = AnalyticsResponse['web'];
export type { Platform } from './store/types';
export type { Reel } from './instagram';
export type { Photo } from '@bheed/data';

export interface ErrorResponse {
  error: { code: string; message: string; details?: { path: string; message: string }[] };
}

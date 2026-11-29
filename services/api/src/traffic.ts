import { CalculateRoutesCommand, GeoRoutesClient } from '@aws-sdk/client-geo-routes';
import {
  epochSeconds,
  gridCell,
  slotInstant,
  type LatLng,
  type SlotKey,
  type TrafficEstimate,
} from '@bheed/core';
import type { Logger } from './log';
import type { Store } from './store/types';

/** Road time for a door-to-door trip leaving at a slot; null means "use typical traffic". */
export interface RoadTraffic {
  readonly source: TrafficEstimate['source'];
  estimate(
    origin: LatLng,
    destinationId: string,
    destination: LatLng,
    slot: SlotKey,
  ): Promise<TrafficEstimate | null>;
}

/** Typical-traffic model only (hour × weekday congestion curves per corridor). */
export const typicalTraffic: RoadTraffic = {
  source: 'typical',
  estimate: async () => null,
};

const ROUTE_CACHE_SECONDS = 10 * 60;

/**
 * Amazon Location Service routes with traffic at the departure time. Two calls per trip
 * (with and without traffic data) give the delay ratio; results are cached for 10 minutes per
 * (origin cell, destination, slot). Any failure falls back to the typical model.
 */
export function amazonLocationTraffic(
  store: Store,
  log: Logger,
  now: () => Date,
  client: Pick<GeoRoutesClient, 'send'> = new GeoRoutesClient({}),
): RoadTraffic {
  async function seconds(
    origin: LatLng,
    destination: LatLng,
    slot: SlotKey,
    traffic: boolean,
  ): Promise<number | null> {
    const response = await client.send(
      new CalculateRoutesCommand({
        Origin: [origin.lng, origin.lat],
        Destination: [destination.lng, destination.lat],
        DepartureTime: slotInstant(slot).toISOString(),
        TravelMode: 'Car',
        Traffic: { Usage: traffic ? 'UseTrafficData' : 'IgnoreTrafficData' },
      }),
    );
    return response.Routes?.[0]?.Summary?.Duration ?? null;
  }

  return {
    source: 'live',
    async estimate(origin, destinationId, destination, slot) {
      const hash = `${gridCell(origin)}>${destinationId}>road`;
      const cached = await store.getRoute(hash, slot);
      if (cached) return cached;
      try {
        const [withTraffic, freeFlow] = await Promise.all([
          seconds(origin, destination, slot, true),
          seconds(origin, destination, slot, false),
        ]);
        if (withTraffic === null || freeFlow === null || freeFlow <= 0) return null;
        const estimate: TrafficEstimate = {
          minutes: withTraffic / 60,
          freeFlowMinutes: freeFlow / 60,
          source: 'live',
        };
        await store.putRoute(hash, slot, estimate, epochSeconds(now()) + ROUTE_CACHE_SECONDS);
        return estimate;
      } catch (error) {
        log.warn('amazon_location_failed', { error: String(error) });
        return null;
      }
    },
  };
}

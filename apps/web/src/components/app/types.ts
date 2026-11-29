import type { LatLng } from '@bheed/core';
import type { WhenMode } from '@/lib/when';

export type Origin =
  { kind: 'current'; point: LatLng | null } | { kind: 'stop'; name: string; point: LatLng };

export interface SearchState {
  cityId: string;
  origin: Origin;
  destinationId: string;
  when: WhenMode;
  time: string;
  flexMins: number;
}

export interface StopOption extends LatLng {
  name: string;
}

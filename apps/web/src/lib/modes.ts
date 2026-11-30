import {
  CORRIDOR_MODES,
  DEFAULT_MODES,
  type CorridorMode,
  type CrowdLevel,
  type Mode,
} from '@bheed/core';
import type { MessageKey } from './i18n';

/** Order of the "How do you want to travel?" chips. */
export const TRAVEL_CHOICES: readonly Mode[] = [
  'local',
  'metro',
  'bus',
  'road',
  'car',
  'bike',
  'cycle',
  'walk',
];

export const MODE_ICON: Record<Mode, string> = {
  local: '🚆',
  metro: '🚇',
  bus: '🚌',
  road: '🚕',
  car: '🚗',
  bike: '🛵',
  cycle: '🚲',
  walk: '🚶',
};

export const STARTING_MODES: Mode[] = [...DEFAULT_MODES];

/** Transit modes need data for the city; your own ways of travelling work everywhere. */
export function modeAvailable(mode: Mode, cityModes: readonly CorridorMode[]): boolean {
  return (
    !(CORRIDOR_MODES as readonly Mode[]).includes(mode) ||
    mode === 'road' ||
    (cityModes as readonly Mode[]).includes(mode)
  );
}

/** The chosen modes that this city can actually plan. */
export function availableModes(
  chosen: readonly Mode[],
  cityModes: readonly CorridorMode[],
): Mode[] {
  return chosen.filter((mode) => modeAvailable(mode, cityModes));
}

/** What the first crowd chip on an option measures. */
export function crowdLabelKey(mode: Mode): MessageKey {
  if (mode === 'walk' || mode === 'cycle') return 'option.onTheWay';
  if (mode === 'road' || mode === 'car' || mode === 'bike') return 'option.traffic';
  return 'option.crowdOnBoard';
}

/** The words for that chip's level: seats on board, traffic on the road, or crowd on the street. */
export function levelLabelKey(mode: Mode, level: CrowdLevel): MessageKey {
  if (mode === 'walk' || mode === 'cycle') return `street.${level}`;
  if (mode === 'road' || mode === 'car' || mode === 'bike') return `traffic.${level}`;
  return `level.${level}`;
}

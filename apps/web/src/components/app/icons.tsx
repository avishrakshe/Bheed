import type { Mode, PlaceKind } from '@bheed/core';
import {
  Building,
  BusFront,
  Car,
  CarTaxiFront,
  Castle,
  Church,
  Crown,
  Footprints,
  Frame,
  GraduationCap,
  Landmark,
  MapPin,
  Mountain,
  Scooter,
  ShoppingBag,
  Store,
  TrainFront,
  TramFront,
  Trees,
  TreePalm,
  WavesHorizontal,
  WavesLadder,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react';

/**
 * Every icon in the app is a thin line icon (lucide, ISC licence) or drawn here in the same
 * style: 24 px grid, round caps, currentColor. No emoji anywhere in the interface.
 */
export const STROKE = 1.75;

/** A bicycle in lucide's style (lucide 1.x has no bicycle). */
export function Bicycle({ size = 24, strokeWidth = STROKE, ...rest }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      <circle cx="5.5" cy="16.5" r="3.5" />
      <circle cx="18.5" cy="16.5" r="3.5" />
      <path d="M5.5 16.5 9 9h6l3.5 7.5" />
      <path d="M9 9 12 16.5h-6.5" />
      <path d="M15 9 13.5 5.5H11" />
      <path d="M12 16.5 15 9" />
    </svg>
  );
}

const MODE: Record<Mode, LucideIcon | typeof Bicycle> = {
  local: TrainFront,
  metro: TramFront,
  bus: BusFront,
  road: CarTaxiFront,
  car: Car,
  bike: Scooter,
  cycle: Bicycle,
  walk: Footprints,
};

export function ModeIcon({ mode, ...props }: { mode: Mode } & LucideProps) {
  const Icon = MODE[mode];
  return <Icon strokeWidth={STROKE} aria-hidden="true" {...props} />;
}

const KIND: Record<PlaceKind, LucideIcon> = {
  beach: TreePalm,
  mall: ShoppingBag,
  park: Trees,
  market: Store,
  temple: Church,
  stadium: Building,
  station: TrainFront,
  monument: Landmark,
  museum: Frame,
  palace: Crown,
  fort: Castle,
  stepwell: WavesLadder,
  lake: WavesHorizontal,
  nature: Mountain,
  mosque: Landmark,
  heritage: Landmark,
  campus: GraduationCap,
};

export function KindIcon({ kind, ...props }: { kind: PlaceKind } & LucideProps) {
  const Icon = KIND[kind] ?? MapPin;
  return <Icon strokeWidth={STROKE} aria-hidden="true" {...props} />;
}

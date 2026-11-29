import { Color } from 'three';

/** Matte, warm, toy-town colours. Same tokens as the CSS. */
export const C = {
  paper: '#f3ebdd',
  plinth: '#dccbab',
  plinthSide: '#c9b38c',
  asphalt: '#5a544b',
  sidewalk: '#e2d3b5',
  lane: '#f3ebdd',
  bestRed: '#c8281e',
  taxiYellow: '#f2b705',
  taxiBlack: '#26241f',
  sea: '#2c5f7c',
  seaLight: '#4f86a3',
  sand: '#e9cf9b',
  trainBody: '#efe6d2',
  trainStripe: '#8a2c3b',
  glass: '#2f3a40',
  pillar: '#cbbd9f',
  palmTrunk: '#8b6a45',
  palmLeaf: '#4f7d4c',
  tank: '#3b4a6b',
  buildings: ['#e9ddc8', '#dda98f', '#cdb68d', '#e8c7a4', '#bfc7b2', '#d9b7a6'],
  people: ['#c8281e', '#f2b705', '#2c5f7c', '#3e7b5a', '#e9835b', '#7a5c9e', '#f3ebdd', '#1c1b18'],
  green: new Color('#3e7b5a'),
  yellow: new Color('#f2b705'),
  red: new Color('#a3241b'),
} as const;

/** Congestion 0..1 to the map colour scale green → yellow → red. */
export function congestionColor(x: number, target: Color): Color {
  if (x < 0.5) return target.copy(C.green).lerp(C.yellow, x * 2);
  return target.copy(C.yellow).lerp(C.red, (x - 0.5) * 2);
}

/** Small deterministic PRNG so the town looks the same on every visit. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

import { Color } from 'three';

/** What a surface is made of. The colours of the livery take the place of `paint` and its like. */
export interface Look {
  readonly color: Color;
  readonly rough: number;
  readonly metal: number;
  /** How clearly the seams and rivets of tank skin show, 0 to 1. */
  readonly skin: number;
  /** How crumpled it is, like a heat blanket, 0 to 1. `CLOTH` is padded, with seams. */
  readonly fold: number;
  /** Cooling tubes that run down a bell, 0 to 1. The shape says how many. */
  readonly tubes: number;
  /** How much its shine varies: brushed metal and worn paint, 0 to 1. */
  readonly wear: number;
}

/** The one value of `fold` that means padded cloth. */
export const CLOTH = 0.1;

const look = (
  color: number,
  rough: number,
  metal: number,
  { skin = 0, fold = 0, tubes = 0, wear = 0.3 }: Partial<Look> = {},
): Look => ({ color: new Color(color), rough, metal, skin, fold, tubes, wear });

/** Everything that keeps its colour whatever the livery is. */
export const LOOKS = {
  steel: look(0xb9b8b5, 0.3, 1, { wear: 0.35 }),
  dull: look(0x908f8c, 0.44, 1, { wear: 0.45 }),
  dark: look(0x3a3b3f, 0.42, 1, { wear: 0.6 }),
  bright: look(0xdad9d6, 0.16, 1, { wear: 0.3 }),
  copper: look(0xc9764a, 0.28, 1, { wear: 0.7 }),
  brass: look(0xcfa04e, 0.27, 1, { wear: 0.6 }),
  gold: look(0xf0a92e, 0.24, 1, { wear: 0.4 }),
  bell: look(0x9a8d83, 0.34, 1, { tubes: 1, wear: 0.7 }),
  smooth: look(0x55504e, 0.36, 1, { wear: 0.7 }),
  inside: look(0x2c2725, 0.62, 0.55, { tubes: 0.8, wear: 0.8 }),
  scorched: look(0x141211, 0.85, 0.1, { wear: 0.6 }),
  carbon: look(0x191a1d, 0.4, 0, { wear: 0.4 }),
  panel: look(0x1d1f23, 0.4, 0, { skin: 0.8, wear: 0.5 }),
  rubber: look(0x101113, 0.62, 0, { wear: 0.2 }),
  blanket: look(0x55524d, 0.62, 0, { fold: 0.8 }),
  foil: look(0xf6b445, 0.27, 1, { fold: 1, wear: 0.2 }),
  silver: look(0xe4e4e4, 0.3, 1, { fold: 0.62, wear: 0.2 }),
  lining: look(0xcfd2d6, 0.86, 0, { fold: CLOTH, wear: 0.06 }),
  shield: look(0x6b3f24, 0.78, 0, { wear: 0.8 }),
  glass: look(0x0a1a30, 0.06, 0.3, { wear: 0 }),
  red: look(0xc43524, 0.42, 0, { wear: 0.3 }),
  blue: look(0x2c6fae, 0.4, 0.2, { wear: 0.3 }),
  white: look(0xe9e8e3, 0.38, 0, { wear: 0.4 }),
  // Only strangers paint their satellites like this.
  yellow: look(0xf2b01e, 0.42, 0, { wear: 0.3 }),
  green: look(0x5f8a34, 0.36, 0, { wear: 0.3 }),
  sky: look(0x58b4ea, 0.4, 0, { wear: 0.2 }),
  cream: look(0xefe2c4, 0.7, 0, { wear: 0.2 }),
  crust: look(0xc07a35, 0.62, 0, { wear: 0.7 }),
  bark: look(0x6d4022, 0.66, 0, { wear: 0.4 }),
  glow: look(0xffc64d, 0.2, 0, { wear: 0 }),
} as const satisfies Record<string, Look>;

export type Fixed = keyof typeof LOOKS;
/** `paint` is the hull, `accent` its stripes, `trim` the dark or light parts between them. */
export type LookName = Fixed | 'paint' | 'accent' | 'trim';

/** What the player chooses for the outside. */
export interface Livery {
  readonly hull: 'white' | 'steel' | 'night';
  /** Colour of the stripes, such as 0xffb71b. */
  readonly accent: number;
  readonly stripes: 'none' | 'bands' | 'check' | 'long';
  /** Goes down the side in large letters. Empty leaves the hull clean. */
  readonly name: string;
}

export function looksOf({ hull, accent }: Livery): Record<LookName, Look> {
  const paint = {
    white: look(0xe8e7e2, 0.33, 0, { skin: 1, wear: 0.7 }),
    steel: look(0xd2d2d2, 0.27, 1, { skin: 1, wear: 0.35 }),
    night: look(0x14294a, 0.3, 0, { skin: 1, wear: 0.6 }),
  }[hull];
  return {
    ...LOOKS,
    paint,
    accent: look(accent, 0.34, 0, { skin: 0.9, wear: 0.5 }),
    trim:
      hull === 'night'
        ? look(0xe3e4e4, 0.36, 0, { skin: 0.8, wear: 0.5 })
        : look(0x1b1d22, 0.4, 0, { skin: 0.8, wear: 0.5 }),
  };
}

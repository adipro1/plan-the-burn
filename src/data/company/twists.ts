import type { Gives } from './parts.ts';

/**
 * What makes one job different from the last one. Every value is a hard rule of the job, and the
 * workshop shows it as a gauge. Each twist can be solved in more than one way.
 */
export interface Twist {
  /** kg with everything on board, where the place on the rocket is a small one. */
  readonly most?: number;
  /** Places in the box that the parts may take. */
  readonly room?: number;
  /** M that the satellite may cost, with the prices of whoever delivers the parts. */
  readonly budget?: number;
  /** Hours that it has to last without any Sun. */
  readonly dark?: number;
  /** W that everything on board may use together. */
  readonly watts?: number;
  readonly asks?: Gives;
  /** Nothing on it may move. */
  readonly still?: true;
  /** No second-hand parts. */
  readonly fresh?: true;
}

/** Several twists at once: the strictest rule of each kind counts. */
export function together(...all: readonly (Twist | undefined)[]): Twist {
  const list = all.filter((one) => one !== undefined);
  const least = (key: 'most' | 'room' | 'budget' | 'watts') => {
    const values = list.flatMap((one) => one[key] ?? []);
    return values.length > 0 ? { [key]: Math.min(...values) } : {};
  };
  const asks: Record<string, number> = {};
  for (const one of list)
    for (const [key, value] of Object.entries(one.asks ?? {}))
      asks[key] = Math.max(asks[key] ?? 0, value);
  const dark = Math.max(0, ...list.map((one) => one.dark ?? 0));
  return {
    ...least('most'),
    ...least('room'),
    ...least('budget'),
    ...least('watts'),
    ...(dark > 0 && { dark }),
    ...(Object.keys(asks).length > 0 && { asks }),
    ...(list.some((one) => one.still) && { still: true as const }),
    ...(list.some((one) => one.fresh) && { fresh: true as const }),
  };
}

/** The wishes that small clients can have, by what they want done. */
export const TWISTS: Readonly<Record<string, Readonly<Record<string, Twist>>>> = {
  message: {
    kitchen: { asks: { signal: 2 } },
    corner: { most: 66 },
    glovebox: { room: 6 },
    winter: { asks: { warmth: 2 } },
    treasurer: { budget: 0.95 },
    cloudy: { dark: 2.6 },
    forever: { asks: { life: 2 } },
    calm: { still: true, dark: 2 },
  },
  experiment: {
    dozing: { still: true, dark: 0.8 },
    stove: { asks: { warmth: 2 } },
    slim: { most: 88 },
    chatty: { asks: { signal: 2 } },
    drawer: { room: 8 },
    grant: { budget: 1.15 },
    thesis: { asks: { life: 2 } },
  },
  load: {
    shivers: { asks: { warmth: 2 } },
    shout: { asks: { signal: 2 } },
    customs: { fresh: true, budget: 1.05 },
    shade: { dark: 2.6 },
    wedge: { room: 6 },
  },
  photo: {
    sheep: { asks: { sharp: 2 } },
    luggage: { most: 74 },
    suitcase: { room: 7 },
    frost: { asks: { warmth: 2 } },
    postcard: { asks: { signal: 2 } },
    pocket: { budget: 1.2 },
    evening: { dark: 2.1 },
    album: { asks: { life: 2 }, fresh: true },
  },
  signal: {
    whisper: { asks: { hearing: 2 } },
    canoe: { most: 73 },
    lunchbox: { room: 8 },
    snow: { asks: { warmth: 2 } },
    club: { budget: 1.15 },
    fog: { dark: 2.2 },
    nerves: { still: true, asks: { life: 2 } },
  },
};

/** A twist by its full name, such as `photo-sheep`. */
export function findTwist(key: string): Twist | undefined {
  const [job = '', name = ''] = key.split('-');
  return TWISTS[job]?.[name];
}

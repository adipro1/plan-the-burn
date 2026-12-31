import type { DriveFind, DriveLeg } from '../game/company/mars/drive.ts';

/** What is written over the film of the drive. The place is quiet, so there is little of it. */
const FINDS: Readonly<Record<DriveFind, string>> = {
  pebbles: 'Round pebbles. Wind does not make them round.',
  layers: 'Thin layers. One for every flood, page after page.',
  clay: 'Clay with cracks. This was a puddle once. A big one.',
  salt: 'White salt in the cracks. The water went and left it here.',
  ripples: 'Small waves, turned to stone.',
  'water-stone': 'Pebbles, layers, and grey-blue inside. A river ran here.',
  devil: 'A dust devil. It is taller than a church and has no plans.',
  shield: 'Our own heat shield. It did its job, so we wave.',
};

export const marsDriveText = {
  skip: 'Skip',
  /** Distance and days, while the first view is on the screen. */
  went: (metres: number, days: number): string =>
    `${metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${String(Math.max(1, Math.round(metres)))} m`} in ${String(days)} ${days === 1 ? 'day' : 'days'}`,
  photo: (name: string, day: number): string => `${name} on Mars, day ${String(day)}`,
  nothing: 'Nothing special. It is still Mars, though.',
  finds: FINDS,
  closed: 'Round pebbles in thin, crossed layers. A river ran here.',
  views: {
    dusk: 'On Mars the evening is blue.',
    dig: 'Sand. The wheels turn, the rover does not.',
    free: 'Backwards first, then forwards. It is out.',
    storm: 'A dust storm. The day goes dark.',
    sleeps: 'It sleeps. Outside, the sky blows past.',
    blind: 'On through the dust. It feels its way.',
    clears: 'The dust settles, and the Sun is back.',
    caught: 'One wheel stands still.',
    shake: 'Shake it. And again.',
    drag: 'One wheel only drags. The other five pull it along.',
  } as Readonly<Record<string, string>>,
  work: {
    deep: 'Now quiet, please. It drills.',
    scratch: 'It scratches the red skin off the stone.',
    wheel: 'No drill on board, so a wheel has to scratch.',
    stare: 'It looks at the stone for a long time.',
  } as Readonly<Record<string, string>>,
  troubles: {
    sand: 'The wheel is in up to the hub.',
    storm: 'This is noon. Really.',
    wheel: 'This is the wheel. It has seen better stones.',
  },
} as const;

/** What the picture shows, in one line. */
export const findWords = (
  { trouble, key, well }: Pick<DriveLeg, 'trouble' | 'key' | 'well'>,
  best: DriveFind | null,
): string => {
  if (trouble) return marsDriveText.troubles[trouble];
  if (!best) return marsDriveText.nothing;
  // Nobody has seen its inside if nobody has opened it.
  if (best === 'water-stone' && (key === 'stare' || !well)) return marsDriveText.closed;
  return FINDS[best];
};

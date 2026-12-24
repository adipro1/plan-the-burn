import type { Growth } from '../game/company/life.ts';

/** What success brings to the land. Used in "New: a kiosk" and "Next win: a playground". */
const things: Readonly<Record<Growth, string>> = {
  camp: 'a caravan',
  wall: 'a wall for your patches',
  coffee: 'a kiosk with terrible coffee',
  garden: 'flower beds and benches',
  dish: 'a dish that listens to the sky',
  rocket: 'your own rocket, sort of',
  solar: 'solar roofs for the cars',
  playground: 'a playground',
  helipad: 'a helicopter',
  dome: 'a telescope',
  blimp: 'an airship',
  ring: 'a gate worth driving through',
};

export const baseText = {
  fresh: (thing: Growth) => `New: ${things[thing]}`,
  next: (thing: Growth) => `Next win: ${things[thing]}`,
  /** Painted on the wall under the name of the agency. */
  wall: (count: number) => (count === 1 ? '1 job done' : `${String(count)} jobs done`),
} as const;

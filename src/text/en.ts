/** The working title. This is the only place the name is written; the page title is filled from it. */
export const GAME_NAME = 'Plan the Burn';

/** Every player-facing string lives here, so another language can be added later. */
export const en = {
  version: (version: string) => `Version ${version}`,
} as const;

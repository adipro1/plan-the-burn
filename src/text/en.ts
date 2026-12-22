/** The working title. This is the only place the name is written; the page title is filled from it. */
export const GAME_NAME = 'Plan the Burn';

/** Every player-facing string lives here, so another language can be added later. */
export const en = {
  mission: {
    name: 'First Orbit',
    goal: (lowest: string, highest: string) =>
      `Stay above ${lowest} and below ${highest}, all the way round.`,
  },
  telemetry: {
    label: 'Telemetry',
    altitude: 'Altitude',
    speed: 'Speed',
    highest: 'Highest point',
    lowest: 'Lowest point',
    deltaV: 'Δv left',
    next: 'Next',
    arrow: '→',
    planned: 'planned',
  },
  events: {
    ignition: 'Burn',
    cutoff: 'Engine off',
    'out-of-propellant': 'Tank empty',
    reentry: 'Re-entry',
    impact: 'Impact',
    'moon-entry': 'Moon’s gravity takes over',
    'moon-exit': 'Earth’s gravity takes over',
    lap: 'Once round',
  },
  plan: {
    label: 'Your plan',
    control: 'Strength of the push at the top of the arc',
    hint: 'You are falling back to Earth. Pull the orange handle.',
    pull: 'Pull',
    verdicts: {
      falls: (minutes: number) => `Falls back into the air after ${minutes} min.`,
      'too-low': (lowest: string) => `It stays up, but dips to ${lowest}. Too low.`,
      good: 'You keep missing the ground. This orbit holds.',
      'too-high': (highest: string) => `It holds, but climbs to ${highest}. Too high.`,
    },
    commit: 'Commit',
  },
  markers: { highest: 'Highest', lowest: 'Lowest', falls: 'Falls into the air' },
  time: {
    label: 'Time',
    pause: 'Pause',
    resume: 'Resume',
    slower: 'Slower',
    faster: 'Faster',
    skip: 'Skip to next event',
    engineOn: 'Engine on',
    coasting: 'Coasting',
  },
  result: {
    label: 'Result',
    good: 'You are in orbit.',
    goodWhy: 'You didn’t go higher. You went sideways fast enough to keep missing the ground.',
    falls: 'You fell back to Earth.',
    fallsWhy: 'You were not going sideways fast enough to miss the ground. Push harder.',
    'too-low': 'You are in orbit, but too low.',
    'too-lowWhy': 'The far side of the orbit dips too close to the air. Push a little harder.',
    'too-high': 'You are in orbit, but too high.',
    'too-highWhy': 'The push at the top lifted the far side too far. Push a little less.',
    planned: 'Planned',
    flown: 'Flown',
    lowest: 'Lowest',
    highest: 'Highest',
    again: 'Fly again',
  },
  sound: { on: 'Turn sound on', off: 'Turn sound off' },
  noGraphics: 'This game needs WebGL, the browser’s 3D graphics. It seems to be switched off here.',
} as const;

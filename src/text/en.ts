/** The working title. This is the only place the name is written; the page title is filled from it. */
export const GAME_NAME = 'Plan the Burn';

/** Every player-facing string lives here, so another language can be added later. */
export const en = {
  title: {
    launch: 'Launch',
    loading: 'Loading Earth',
  },
  launch: { label: 'Launch film', skip: 'Skip' },
  radio: {
    label: 'Radio',
    speakers: {
      marlow: { name: 'Marlow', role: 'Flight director' },
      reyes: { name: 'Reyes', role: 'Flight dynamics' },
      brandt: { name: 'Brandt', role: 'Propulsion' },
      lindqvist: { name: 'Lindqvist', role: 'Guidance' },
    },
    calls: {
      arrival: (altitude: string) =>
        `Booster’s gone. You’re at ${altitude}, and you’ll fall back before you make it round. Let’s fix that.`,
      retry: 'Same arc, fresh start. Your last plan is still in place.',
      waiting:
        'You are high enough already. Pull along the path, because sideways speed is missing.',
      closed:
        'There, it closes. Now the path curves exactly as fast as the ground does: that is an orbit.',
      'climbs-too-high':
        'Look at the far side. A push here lifts the point opposite, the apoapsis.',
      ignition: 'Engine is lit and happy. Pushing straight along the path, what we call prograde.',
      cutoff: (difference: string) => ({
        over: `Engine off, ${difference} more than planned. Normal guidance error.`,
        under: `Engine off, ${difference} less than planned. Normal guidance error.`,
      }),
      good: 'That’s an orbit. Nicely flown.',
      falls:
        'The path still cut through the air. Faster sideways, and the ground curves away in time.',
      'too-low': 'It closes, but the low point, the periapsis, scrapes the air.',
      'too-high': 'That was more push than the job needed. I like my propellant in the tank.',
    },
  },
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
    hint: 'Your path runs into Earth. Pull the orange handle.',
    pull: 'Pull',
    verdicts: {
      falls: (minutes: number) => `Falls back into the atmosphere after ${minutes} min.`,
      'too-low': (lowest: string) => `It stays up, but dips to ${lowest}. Too low.`,
      good: 'It closes. This orbit holds.',
      'too-high': (highest: string) => `It holds, but climbs to ${highest}. Too high.`,
    },
    commit: 'Commit',
  },
  markers: { highest: 'Highest', lowest: 'Lowest', falls: 'Hits the atmosphere' },
  time: {
    label: 'Time',
    pause: 'Pause',
    resume: 'Resume',
    slower: 'Slower',
    faster: 'Faster',
    auto: 'Auto',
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
    next: 'Continue',
  },
  naming: {
    label: 'Name your agency',
    why: 'Your first spacecraft is in orbit. Somebody has to own it.',
    field: 'Agency name',
    done: 'Name it',
  },
  founded: {
    inOrbit: 'First spacecraft in orbit',
    end: 'This is as far as the game goes today. Headquarters and more missions are being built.',
    phone:
      'This is as far as the game goes today. The coming missions will need a bigger screen. Your agency’s name is saved on this device only.',
    again: 'Fly again',
    share: 'Share',
    copy: 'Copy link',
    copied: 'Link copied',
    notCopied: 'Copying did not work',
    shareText: `I just put a spacecraft into orbit in ${GAME_NAME}.`,
  },
  credits: {
    open: 'Credits',
    close: 'Close',
    title: 'Credits',
    note: 'The makers of these pictures, fonts and tools have nothing to do with this game and do not endorse it.',
  },
  sound: { on: 'Turn sound on', off: 'Turn sound off' },
  noGraphics: 'This game needs WebGL, the browser’s 3D graphics. It seems to be switched off here.',
} as const;

/** The name proposed in the design document. */
export const NEW_NAME = 'Field to Orbit';

/** Every text about the land and the launch. */
export const landText = {
  loading: 'Building the land',
  failed: 'The land could not be loaded. Check the internet connection, then load the page again.',
  noGraphics:
    'This browser cannot draw 3D pictures. Turn on hardware acceleration in its settings, or try Chrome, Edge or Firefox.',
  phone: {
    title: 'This game needs a computer',
    text: 'It is made for a large screen with a mouse or touchpad. Please open this page on a laptop or desktop computer.',
    anyway: 'Open it anyway',
  },
  help: 'Drag to look around, scroll to go closer, click a building to visit it.',
  time: 'Time of day',
  hour: (hour: number) =>
    `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`,
  back: 'Back to the whole land',
  launch: {
    ready: 'All stations are ready. The decision is yours.',
    go: 'Go for launch',
    notNow: 'Not today',
    skip: 'Skip to orbit',
    height: 'Height',
    speed: 'Speed',
    orbitSpeed: 'Speed in orbit',
    fast: (times: string) => `Time runs ${times} as fast`,
  },
  captions: {
    arms: 'The arms of the tower swing away.',
    ignition: 'Nine engines light.',
    liftoff: 'Lift-off.',
    land: 'Seen from your land, three kilometres away. The sound takes nine seconds to get here.',
    along: 'It leans over early, because an orbit is mostly speed to the side.',
    air: 'Now the air pushes hardest against the rocket.',
    hull: 'The view from the hull. The sky turns black.',
    cutoff: 'Engines off. The first stage has done its work.',
    separation: 'It falls away.',
    upper: 'The second stage takes over.',
    fairing: 'No air is left up here, so the shell can go.',
    climb: 'Six more minutes of pushing, mostly sideways.',
    orbit: 'Engine off. It is in orbit.',
    release: 'The satellite is free.',
    signal: 'First signal. Your satellite is alive.',
  },
  smooth: {
    title: 'Smoothness',
    open: 'Smoothness and detail',
    close: 'Close',
    land: 'On the land',
    launch: 'During the launch',
    none: 'Not measured yet',
    value: (average: number, slowest: number) =>
      `${average} pictures a second, slowest moments ${slowest}`,
    sharpness: 'Sharpness',
    drawn: (share: string, drawn: readonly [number, number], screen: readonly [number, number]) =>
      `${share}, ${drawn[0]} × ${drawn[1]} of ${screen[0]} × ${screen[1]} pixels`,
    chipTime: 'Work for the graphics chip',
    chipTimeValue: (ms: string) => `${ms} thousandths of a second for each picture`,
    slowLand: 'Late pictures on the land',
    slowLaunch: 'Late pictures during the launch',
    noneLate: 'none',
    chip: 'Graphics chip',
    copy: 'Copy for Claude',
    copied: 'Copied',
    look: 'Detail',
    looks: { auto: 'Automatic', smooth: 'Smooth', beautiful: 'Beautiful' },
    note: 'Automatic keeps the game smooth and lowers the sharpness if it has to.',
  },
  sound: { on: 'Turn sound on', off: 'Turn sound off' },
  credits: 'Credits',
  old: 'The older version of the game',
} as const;

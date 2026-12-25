import type { MeetEnd, MeetKind, MeetOption } from '../game/company/rocket/meet.ts';

/** Two craft meet in orbit: what mission control says, and what the player can answer. */

type Words = readonly [name: string, price: string];
interface Call {
  readonly says: string;
  readonly choices: Readonly<Record<string, Words>>;
}

/** What each kind says itself. Everything else is the same for all of them. */
const PACE: Readonly<Partial<Record<MeetKind, string>>> = {
  rescue: 'There it is. How fast do we go?',
  junk: 'Junk ahead. How fast do we go?',
  telescope: 'The next piece is close. How fast?',
  dock: 'Our own station, right ahead. How fast?',
};
const GRAB: Readonly<Partial<Record<MeetKind, string>>> = {
  rescue: 'Five metres. Shall we take hold?',
  junk: 'Five metres. Shall we catch it?',
  telescope: 'Five metres. Shall we join them?',
  dock: 'Five metres. Shall we dock?',
};

const calls: Readonly<Record<string, Call>> = {
  pace: {
    says: 'How fast do we go?',
    choices: {
      quick: ['Quick', 'Takes gas, and is less exact'],
      steady: ['Steady', 'As in the training'],
      slow: ['Slow', 'Exact, but the battery runs down'],
    },
  },
  sun: {
    says: 'The Sun is right in the camera!',
    choices: {
      on: ['Fly on', 'Nobody sees much'],
      wait: ['Wait for it to climb', 'Costs battery'],
    },
  },
  stuck: {
    says: 'A thruster is stuck open!',
    choices: {
      close: ['Shut that side off', 'The rest is less exact'],
      fight: ['Push against it', 'Costs a lot of gas'],
      back: ['Back off and restart', 'Costs time and gas'],
    },
  },
  spins: {
    says: 'It spins twice as fast as we thought.',
    choices: {
      on: ['Go in anyway', 'Hard to time'],
      watch: ['Watch it for a while', 'Costs battery'],
      along: ['Fly around with it', 'Costs a lot of gas'],
    },
  },
  breaks: {
    says: 'A piece came off. It flies at us!',
    choices: {
      stay: ['Hold still', 'It may go past'],
      dodge: ['Get out of the way', 'Costs gas'],
    },
  },
  silence: {
    says: 'We lose the radio in a minute.',
    choices: {
      alone: ['Let it fly alone', 'It is less exact without us'],
      wait: ['Wait for the radio', 'Costs battery'],
    },
  },
  grab: {
    says: 'Five metres. Shall we go in?',
    choices: {
      now: ['Now', 'As it is'],
      wait: ['One more turn', 'Until it faces us'],
      straighten: ['Line up first', 'Takes a few minutes'],
      round: ['Go round again', 'One orbit. The battery fills up'],
    },
  },
  again: {
    says: 'It slipped off. Once more?',
    choices: {
      again: ['Try again', 'Costs gas'],
      leave: ['Let it go', 'And bring no more trouble'],
    },
  },
  push: {
    says: 'Ready. How hard do we push it off?',
    choices: {
      soft: ['Gently', 'Takes a while to be clear'],
      firm: ['Firmly', 'It will tumble, and that takes gas'],
    },
  },
  wing: {
    says: 'One wing does not open!',
    choices: {
      shake: ['Shake it', 'A few short puffs'],
      spin: ['Spin the whole thing', 'Costs a lot of gas'],
      warm: ['Turn it to the Sun', 'Everything gets easier when it is warm'],
    },
  },
  cover: {
    says: 'The cover of the eye is stuck!',
    choices: {
      shake: ['Shake it', 'A few short puffs'],
      warm: ['Turn it to the Sun', 'Everything gets easier when it is warm'],
    },
  },
  loosen: {
    says: 'Still stuck. What now?',
    choices: {
      shake: ['Shake it', 'A few short puffs'],
      spin: ['Spin the whole thing', 'Costs a lot of gas'],
      warm: ['Turn it to the Sun', 'Everything gets easier when it is warm'],
      leave: ['Leave it like that', 'Half is better than nothing'],
    },
  },
};

/** For some things the same question sounds different. */
const JUNK_SAYS: Readonly<Record<string, string>> = {
  'spins paint': 'That can spins like a top.',
  'spins glove': 'It waves at us. Quite fast.',
  'breaks paint': 'The lid is off. It was full!',
};
const CHOICES: Readonly<Record<string, Words>> = {
  'junk now net': ['Throw the net', 'As it is'],
  'junk now arm': ['Grab it now', 'As it is'],
  'rescue now clamp': ['Take hold now', 'As it is'],
  'dock now port': ['Go in', 'As it is'],
  'telescope now port': ['Go in', 'As it is'],
};

export function callText(
  kind: MeetKind,
  call: string,
  junk: string | null,
): { readonly says: string; choice(option: MeetOption, tool: string): Words } {
  const usual = calls[call];
  const says =
    (call === 'pace' ? PACE[kind] : call === 'grab' ? GRAB[kind] : undefined) ??
    JUNK_SAYS[`${call} ${junk ?? ''}`] ??
    usual?.says ??
    '';
  return {
    says,
    choice: ({ key }, tool) =>
      CHOICES[`${kind} ${key} ${tool}`] ?? usual?.choices[key] ?? [key, ''],
  };
}

/** One line for each part of the film. Empty where the picture says it all. */
const captions: Readonly<Record<string, string>> = {
  far: '',
  glide: '',
  sunrise: 'The Sun climbs. Now we can see.',
  stuck: '',
  recover: 'Back on course.',
  restart: 'Off and on again. It works.',
  spins: '',
  watch: 'Counting the turns.',
  along: 'Now it stands still, and the Earth turns.',
  breaks: '',
  passes: 'Past us. Barely.',
  hit: 'It hit a panel. We still fly.',
  dodge: 'That was close.',
  silence: '',
  waits: 'There they are again.',
  close: '',
  round: 'Once around the Earth.',
  turn: 'Wait for it.',
  last: '',
  missed: 'It slipped off.',
  back: 'Second try.',
  leave: '',
  held: 'We have it.',
  crooked: 'It hangs on. Just.',
  lift: 'Up you go.',
  pull: 'Down with it.',
  evening: '',
  lamps: 'Somebody left the light on.',
  joined: '',
  'lets-go': 'Off it goes.',
  tumbles: 'Easy now.',
  leaves: 'All alone up here.',
  unfold: '',
  unfolded: 'Both wings. It lives.',
  half: 'One wing. It will do.',
  'try-shake': 'Shake it.',
  'try-spin': 'Hold on to something.',
  'try-warm': 'A little sunshine.',
  stays: 'Not yet.',
  eye: 'It sees.',
  'half-eye': 'It squints.',
};
const JUNK_CAPTIONS: Readonly<Record<string, string>> = {
  'far stage': 'An old rocket stage. Its owner says it is not his.',
  'far weather': 'A weather satellite. It still says rain.',
  'far paint': 'A can of paint. Somebody was not done yet.',
  'far glove': 'A glove. Somebody still has the other one.',
  'held paint': 'Got it. White, still wet.',
  'held glove': 'Got it. Size nine.',
  'held weather': 'Got it. The rain is over.',
  'held stage': 'Got you.',
  'passes paint': 'A lot of white. None of it on us.',
  'hit paint': 'We are a little whiter now.',
  'pull stage': 'It always came back, they said.',
  'pull glove': 'Wave goodbye.',
};
const KIND_CAPTIONS: Readonly<Record<string, string>> = {
  'far rescue': 'A lost satellite. It sinks a little every day.',
  'far telescope': 'One more piece for the big eye.',
  'far dock': 'There she is.',
  'far station': 'A whole station in one piece. Nearly.',
  'held telescope': 'One piece now.',
  'held dock': '',
  'last dock': '',
  'joined telescope': 'Two down. One to go.',
};

export function captionOf(
  kind: MeetKind,
  section: string,
  junk: string | null,
  leg: number,
): string {
  if (section === 'far' && kind === 'telescope' && leg === 1)
    return 'The first piece of the big eye.';
  if (section === 'unfolded' && kind === 'telescope') return 'Both wings. One down, two to go.';
  return (
    JUNK_CAPTIONS[`${section} ${junk ?? ''}`] ??
    KIND_CAPTIONS[`${section} ${kind}`] ??
    captions[section] ??
    ''
  );
}

export const meetText = {
  distance: 'Distance',
  metres: (value: number) => (value >= 20 ? value.toFixed(0) : value.toFixed(1)),
  metresUnit: 'm',
  speed: 'Speed',
  speedValue: (value: number) => value.toFixed(2),
  speedUnit: 'm/s',
  gas: 'Gas',
  battery: 'Battery',
  skip: 'Skip',
  timer: 'Time to decide',
  idle: 'If you say nothing, the crew decides.',
  /** Left after a choice. */
  left: 'Left after it',
  empty: 'Not enough left',
  chance: (who: string, percent: string) => `${who} says ${percent}`,
  lights: 'Both lights are green',
  picture: 'The first picture. Nobody has seen this one before.',
  blurred: 'A little blurred. Still nobody has seen it before.',
  /** What is painted on the things that float around. */
  painted: {
    stage: 'RapidSpace',
    slogan: 'We always come back',
    weather: 'Weather',
    paint: 'Rocket white',
    drips: 'Does not drip',
    eye: 'The Eye',
  },
} as const;

const height = (km: number | null) => `${String(Math.round((km ?? 0) / 10) * 10)} km`;

/** The same in a few words, over the card. The telescope takes three flights. */
export function endTitle(kind: MeetKind, leg: number, { outcome, cause }: MeetEnd): string {
  if (outcome === 'lost') return 'So near, and then not';
  const whole = outcome === 'success';
  switch (kind) {
    case 'rescue':
      return whole ? 'Awake again' : 'Awake, for a while';
    case 'junk':
      return whole ? 'Swept clean' : 'Lower, at least';
    case 'station':
      return whole ? 'Your station is up' : 'Up, on one wing';
    case 'dock':
      return whole ? 'Docked' : 'Docked, just about';
    case 'telescope':
      if (cause === 'half-open') return 'Half open';
      if (leg === 3) return whole ? 'The eye is open' : 'The eye squints';
      return whole ? `Piece ${String(leg)} of 3 is up` : 'Up, but crooked';
  }
}

/** One sentence about how it ended, for the card and the news. */
export function endText(kind: MeetKind, end: MeetEnd): string {
  const { outcome, cause } = end;
  if (outcome === 'lost')
    return kind === 'dock'
      ? 'The two never came together. The station is still there.'
      : kind === 'telescope'
        ? 'The piece is lost, and the eye still waits for it.'
        : 'It slipped away, and there was no gas for another try.';
  switch (kind) {
    case 'rescue':
      return outcome === 'success'
        ? `Back up at ${height(end.height)}. It works for years to come.`
        : `Held on crooked, so it only got up to ${height(end.height)}.`;
    case 'junk':
      return outcome === 'success'
        ? 'It burned up over the sea. One piece less up there.'
        : `Held on crooked. It dips to ${height(end.height)} now, and the air does the rest in time.`;
    case 'station':
      return outcome === 'success'
        ? 'The station is up, with both wings open.'
        : 'The station is up, with one wing and half of its power.';
    case 'dock':
      return outcome === 'success'
        ? 'Two green lights. The station has its first visitor.'
        : 'One green light. It holds, but nobody should shake it.';
    case 'telescope':
      return outcome === 'success'
        ? 'The piece is in its place.'
        : cause === 'half-open'
          ? 'It works, but only half of it is open.'
          : 'The piece sits a little crooked.';
  }
}

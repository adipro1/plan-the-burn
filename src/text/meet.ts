import type { MeetEnd, MeetKind, MeetOption, Why } from '../game/company/rocket/meet.ts';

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
      quick: ['Quick', 'Saves battery, takes gas'],
      steady: ['Steady', 'As in the training'],
      slow: ['Slow', 'Takes its time, and the battery'],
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
      close: ['Shut that side off', 'We steer with half of them'],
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
      alone: ['Let it fly alone', 'It has never done that'],
      wait: ['Wait for the radio', 'Costs battery, and it gets dark'],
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
      firm: ['Firmly', 'It tumbles. That gas may be missing later'],
    },
  },
  wing: {
    says: 'One wing does not open!',
    choices: {
      shake: ['Shake it', 'If it fails, the wing jams tighter'],
      spin: ['Spin the whole thing', 'If it fails, the wing jams tighter'],
      warm: ['Turn it to the Sun', 'Even if it stays shut, it is nearly free then'],
    },
  },
  cover: {
    says: 'The cover of the eye is stuck!',
    choices: {
      shake: ['Shake it', 'A few short puffs'],
      warm: ['Turn it to the Sun', 'The next push works far better'],
    },
  },
  loosen: {
    says: 'Still stuck. What now?',
    choices: {
      shake: ['Shake it', 'A few short puffs'],
      spin: ['Spin the whole thing', 'Costs a lot of gas'],
      warm: ['Turn it to the Sun', 'The next push works far better'],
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

/** What made it hard, in the words of whoever steers. */
const WHY: Readonly<Record<Why, string>> = {
  quick: 'too fast',
  side: 'half of the thrusters were off',
  spins: 'it spun too fast to follow',
  hit: 'our panel was bent',
  alone: 'nobody was on the radio',
  sun: 'the Sun was in the way',
  dark: 'it was dark',
  turned: 'it was turned away from us',
  tilted: 'we were not lined up',
};
/** Why it slipped off: the two things that counted most. The light first, then what was said. */
export function whyText(why: readonly Why[]): string {
  const [first, second] = why.slice(0, 2).map((one) => WHY[one]);
  if (first === undefined) return 'Nobody did anything wrong. A hand too far to the left.';
  const line = second === undefined ? first : `${first}, and ${second}`;
  return `${line.charAt(0).toUpperCase()}${line.slice(1)}.`;
}
/** The same while it can still be mended. */
const HARD: Readonly<Record<Why, string>> = {
  quick: 'we came in fast',
  side: 'half of the thrusters are off',
  spins: 'it spins too fast to follow',
  hit: 'our panel is bent',
  alone: 'nobody is on the radio',
  sun: 'the Sun is in the way',
  dark: 'it is dark',
  turned: 'it is turned away from us',
  tilted: 'we are not lined up',
};
export function hardText(why: readonly Why[]): string {
  const [first, second] = why.slice(0, 2).map((one) => HARD[one]);
  if (first === undefined) return '';
  const line = second === undefined ? first : `${first}, and ${second}`;
  return `Not easy: ${line}.`;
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
  aim: 'Aim',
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
  /** Under the numbers of a contact. Walking is ten times as fast. */
  touch: {
    name: 'Speed at touch',
    value: (value: number) => `${value.toFixed(2)} m/s`,
    like: 'Slower than a tortoise in a hurry',
  },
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
      return whole ? 'Your own station' : 'One wing short';
    case 'dock':
      return whole ? 'Docked' : 'Docked, just about';
    case 'telescope':
      if (cause === 'half-open') return 'Half open';
      if (leg === 3) return whole ? 'The eye is open' : 'The eye squints';
      return whole ? `Piece ${String(leg)} of 3 is up` : 'Up, but crooked';
  }
}

/** One sentence about how it ended, for the card and the news. */
export function endText(kind: MeetKind, end: MeetEnd, leg = 1): string {
  const { outcome, cause, why = [] } = end;
  if (outcome === 'lost' && cause === 'missed' && why.length > 0 && kind !== 'telescope')
    return `${whyText(why)}${kind === 'dock' ? ' The station is still there.' : ''}`;
  if (outcome === 'lost')
    return kind === 'dock'
      ? 'The two never came together. The station is still there.'
      : kind === 'telescope'
        ? 'The piece is lost, and the eye still waits for it.'
        : 'It slipped away, and nobody could follow.';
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
        ? leg === 3
          ? 'All three pieces are one eye now, and it is wide open.'
          : 'The piece is in its place.'
        : cause === 'half-open'
          ? 'It works, but only half of it is open.'
          : 'The piece sits a little crooked.';
  }
}

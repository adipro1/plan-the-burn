import type { Outcome, TestKind } from '../../game/company/state.ts';
import type { PartFunction } from './parts.ts';

/** How a flight ends, for the eye and the ear. */
export type Ending =
  | 'signal'
  | 'weak'
  | 'silence'
  /** The satellite turns head over heels and never points its antenna home. */
  | 'tumble'
  /** The rocket bursts low over the bay. */
  | 'fireball'
  /** The air tears it apart, high up. */
  | 'breakup'
  /** The upper engine bursts where there is no air and no sound. */
  | 'burst';

/** The moment of the flight in which it happens. */
export type Moment = 'low' | 'air' | 'hull' | 'fairing' | 'climb' | 'orbit';

export interface Choice {
  readonly key: string;
  /** Chance of the good end, before the signs, the crew, the tests and the luck of the day. */
  readonly chance: number;
  readonly good: Outcome;
  readonly bad: Outcome;
  /** How a lost flight ends after this choice. */
  readonly ending?: Ending;
  /** M that it costs, whatever comes of it. */
  readonly money?: number;
}

/**
 * What the readings say this time. The same trouble comes with one of two signs, and each makes
 * another answer the better one, so that nobody can learn the answers by heart.
 */
export type Sign = Readonly<Record<string, number>>;

export interface Trouble {
  /** `fault`: a hidden fault of the satellite shows. `rocket`: the rented rocket. `scare`: nobody knows yet. */
  readonly from: 'fault' | 'rocket' | 'scare';
  readonly at: Moment;
  /** The hidden faults that look like this. */
  readonly faults?: readonly string[];
  /** It only happens to satellites with one of these, the more so the worse the part is. */
  readonly parts?: readonly (PartFunction | 'body' | 'cargo')[];
  /** What was broken on the rocket. */
  readonly cause?: string;
  /** A test of the satellite that makes it sturdier against this. */
  readonly helps?: TestKind;
  readonly signs: readonly [Sign, Sign];
  readonly choices: readonly Choice[];
  /** What happens if nobody decides. It is worse than every answer. */
  readonly idle: Omit<Choice, 'key'>;
}

type More = Pick<Choice, 'ending' | 'money'>;
/** All or nothing. */
const all = (key: string, chance: number, more: More = {}): Choice => ({
  key,
  chance,
  good: 'success',
  bad: 'lost',
  ...more,
});
/** If it fails, half of the satellite still works. */
const mild = (key: string, chance: number, more: More = {}): Choice => ({
  key,
  chance,
  good: 'success',
  bad: 'partial',
  ...more,
});
/** Gives up a part of the result to keep the rest. */
const half = (key: string, chance: number, more: More = {}): Choice => ({
  key,
  chance,
  good: 'partial',
  bad: chance === 1 ? 'partial' : 'lost',
  ...more,
});

type Plain = Pick<Trouble, 'at' | 'signs' | 'choices'> & Partial<Pick<Trouble, 'helps' | 'parts'>>;
/** The rented rocket is in trouble, and with it everything on board. */
const rocket = (cause: string, ending: Ending, info: Plain): Trouble => ({
  from: 'rocket',
  cause,
  ...info,
  choices: info.choices.map((one) => ({ ending, ...one })),
  idle: { chance: 0.28, good: 'success', bad: 'lost', ending },
});
/** It may be nothing. Whoever overreacts, or is wrong, hurts the satellite. */
const scare = (info: Plain): Trouble => ({
  from: 'scare',
  ...info,
  idle: { chance: 0.12, good: 'success', bad: 'partial' },
});
/** A fault that would end the mission. */
const grave = (faults: readonly string[], ending: Ending, info: Plain): Trouble => ({
  from: 'fault',
  faults,
  ...info,
  choices: info.choices.map((one) => ({ ending, ...one })),
  idle: { chance: 0.04, good: 'success', bad: 'lost', ending },
});
/** A fault that the satellite could live with, badly. */
const minor = (faults: readonly string[], info: Plain): Trouble => ({
  from: 'fault',
  faults,
  ...info,
  idle: { chance: 0.5, good: 'partial', bad: 'lost', ending: 'silence' },
});

export const TROUBLES: Readonly<Record<string, Trouble>> = {
  // The rented rocket.
  'engine-pressure': rocket('cracked-pipe', 'fireball', {
    at: 'low',
    signs: [
      { shut: 0.1, push: -0.16 },
      { shut: -0.12, push: 0.08 },
    ],
    choices: [all('shut', 0.7, { money: 0.25 }), all('push', 0.62), half('throttle', 0.93)],
  }),
  balloons: rocket('stuck-fin', 'fireball', {
    at: 'low',
    signs: [
      { climb: 0.08, hold: -0.14 },
      { climb: -0.12, hold: 0.08 },
    ],
    choices: [all('climb', 0.68), all('hold', 0.68), half('slow', 0.92)],
  }),
  'late-autopilot': rocket('lazy-autopilot', 'breakup', {
    at: 'low',
    signs: [
      { hand: 0.1, reset: -0.1 },
      { hand: -0.14, reset: 0.08 },
    ],
    choices: [all('hand', 0.64), all('reset', 0.68), half('follow', 0.93)],
  }),
  shaking: rocket('loose-strut', 'breakup', {
    at: 'air',
    helps: 'shaking',
    signs: [
      { soften: 0.08, push: -0.14 },
      { soften: -0.12, push: 0.1 },
    ],
    choices: [all('soften', 0.7, { money: 0.2 }), all('push', 0.6), half('crawl', 0.94)],
  }),
  flapping: rocket('stuck-fin', 'breakup', {
    at: 'air',
    signs: [
      { roll: 0.08, blow: -0.12 },
      { roll: -0.14, blow: 0.08 },
    ],
    choices: [all('roll', 0.68), all('blow', 0.66), half('crawl', 0.92)],
  }),
  lightning: rocket('burnt-computer', 'breakup', {
    at: 'hull',
    signs: [
      { spare: 0.1, trust: -0.18 },
      { spare: -0.14, trust: 0.1 },
    ],
    choices: [all('spare', 0.68), all('trust', 0.66), half('blind', 0.92)],
  }),
  'stuck-shell': rocket('dead-bolt', 'tumble', {
    at: 'fairing',
    signs: [
      { fire: 0.08, swing: -0.1 },
      { fire: -0.16, swing: 0.06 },
    ],
    choices: [all('fire', 0.7), all('swing', 0.67), half('push', 0.9)],
  }),
  'rough-engine': rocket('bad-injector', 'burst', {
    at: 'climb',
    signs: [
      { restart: 0.08, push: -0.16 },
      { restart: -0.16, push: 0.1 },
    ],
    choices: [all('restart', 0.7), all('push', 0.62), half('gentle', 0.94)],
  }),
  thirst: rocket('worn-pump', 'burst', {
    at: 'climb',
    signs: [
      { lean: -0.14, swap: 0.08 },
      { lean: 0.08, swap: -0.12 },
    ],
    choices: [all('lean', 0.66), all('swap', 0.68, { money: 0.2 }), half('low', 0.94)],
  }),
  frost: rocket('icy-valve', 'burst', {
    at: 'climb',
    signs: [
      { heat: 0.1, hammer: -0.12 },
      { heat: -0.14, hammer: 0.08 },
    ],
    choices: [all('heat', 0.66), all('hammer', 0.66), half('coast', 0.92)],
  }),

  // It may be something or nothing. The satellite's own parts make some of these more likely.
  gauge: scare({
    at: 'low',
    signs: [{ trust: 0.1 }, { trust: -0.3, shut: 0.06 }],
    choices: [mild('trust', 0.82), mild('shut', 0.72)],
  }),
  gust: scare({
    at: 'air',
    parts: ['panel'],
    helps: 'shaking',
    signs: [
      { lean: 0.08, straight: -0.14 },
      { lean: -0.2, straight: 0.1 },
    ],
    choices: [mild('lean', 0.74), mild('straight', 0.74)],
  }),
  knock: scare({
    at: 'air',
    parts: ['body', 'cargo'],
    helps: 'shaking',
    signs: [{ ignore: 0.1 }, { ignore: -0.28, ease: 0.06 }],
    choices: [mild('ignore', 0.8), mild('ease', 0.86, { money: 0.2 })],
  }),
  blackout: scare({
    at: 'hull',
    parts: ['radio'],
    signs: [{ wait: 0.1 }, { wait: -0.3, switch: 0.08 }],
    choices: [mild('wait', 0.82), mild('switch', 0.72)],
  }),
  passenger: scare({
    at: 'fairing',
    parts: ['camera', 'receiver', 'radio'],
    signs: [
      { wash: 0.08, leave: -0.16 },
      { wash: -0.16, leave: 0.1 },
    ],
    choices: [mild('wash', 0.74), mild('leave', 0.76)],
  }),
  slosh: scare({
    at: 'climb',
    parts: ['tank', 'cargo', 'body'],
    signs: [{ let: 0.1 }, { let: -0.28, steer: 0.08 }],
    choices: [mild('let', 0.8), mild('steer', 0.74)],
  }),
  'golf-cart': scare({
    at: 'climb',
    parts: ['battery'],
    helps: 'shaking',
    signs: [
      { sleep: 0.08, ride: -0.24 },
      { sleep: -0.12, ride: 0.1 },
    ],
    choices: [mild('sleep', 0.76), mild('ride', 0.76)],
  }),
  'late-call': scare({
    at: 'orbit',
    parts: ['radio', 'computer'],
    signs: [{ wait: 0.1 }, { wait: -0.3, restart: 0.08 }],
    choices: [mild('wait', 0.82), mild('restart', 0.74)],
  }),
  'wrong-number': scare({
    at: 'orbit',
    parts: ['radio'],
    signs: [
      { talk: 0.1, channel: -0.1 },
      { talk: -0.26, channel: 0.08 },
    ],
    choices: [mild('talk', 0.76), mild('channel', 0.78)],
  }),
  'black-photo': scare({
    at: 'orbit',
    parts: ['camera'],
    signs: [{ dawn: 0.12 }, { dawn: -0.3, cap: 0.1 }],
    choices: [mild('dawn', 0.8), mild('cap', 0.74)],
  }),
  'two-lamps': scare({
    at: 'orbit',
    parts: ['panel'],
    helps: 'shaking',
    signs: [
      { believe: 0.1, nudge: -0.06 },
      { believe: -0.28, nudge: 0.1 },
    ],
    choices: [mild('believe', 0.8), mild('nudge', 0.74)],
  }),
  echo: scare({
    at: 'orbit',
    parts: ['receiver', 'computer'],
    signs: [
      { half: 0.1, both: -0.12 },
      { half: -0.18, both: 0.12 },
    ],
    choices: [mild('half', 0.76), mild('both', 0.74)],
  }),

  // A hidden fault of the satellite shows, and sometimes it can still be saved.
  'no-answer': grave(['loose-plug', 'loose-cable', 'computer-crash'], 'silence', {
    at: 'orbit',
    signs: [
      { restart: 0.1, orbit: -0.12 },
      { restart: -0.14, orbit: 0.06 },
    ],
    choices: [all('restart', 0.42), half('orbit', 0.76)],
  }),
  'cold-lamp': grave(['loose-cable', 'cracked-frame'], 'silence', {
    at: 'orbit',
    signs: [
      { roll: 0.1, sip: -0.1 },
      { roll: -0.12, sip: 0.06 },
    ],
    choices: [all('roll', 0.42), half('sip', 0.76)],
  }),
  parrot: grave(['computer-crash', 'loose-plug'], 'silence', {
    at: 'orbit',
    signs: [
      { wipe: 0.1, simple: -0.1 },
      { wipe: -0.14, simple: 0.06 },
    ],
    choices: [all('wipe', 0.44), half('simple', 0.78)],
  }),
  'hot-radio': grave(['hot-radio'], 'silence', {
    at: 'orbit',
    signs: [
      { shade: 0.1, whisper: -0.12 },
      { shade: -0.14, whisper: 0.06 },
    ],
    choices: [all('shade', 0.42), half('whisper', 0.78)],
  }),
  slower: grave(['hot-radio'], 'silence', {
    at: 'orbit',
    signs: [
      { short: 0.08, off: -0.12 },
      { short: -0.1, off: 0.1 },
    ],
    choices: [half('short', 0.8), all('off', 0.42)],
  }),
  'cold-engine': grave(['frozen-valve', 'cracked-nozzle', 'leaking-tank'], 'silence', {
    at: 'orbit',
    signs: [
      { warm: 0.1, drift: -0.12 },
      { warm: -0.14, drift: 0.06 },
    ],
    choices: [all('warm', 0.42), half('drift', 0.78)],
  }),
  'little-cloud': grave(['leaking-tank', 'frozen-valve', 'cracked-nozzle'], 'tumble', {
    at: 'orbit',
    signs: [
      { now: 0.1, close: -0.1 },
      { now: -0.14, close: 0.06 },
    ],
    choices: [all('now', 0.44), half('close', 0.76)],
  }),
  creak: grave(['cracked-frame'], 'tumble', {
    at: 'orbit',
    signs: [
      { still: 0.06, turn: -0.12 },
      { still: -0.12, turn: 0.1 },
    ],
    choices: [half('still', 0.78), all('turn', 0.42)],
  }),
  clink: grave(['broken-cargo'], 'silence', {
    at: 'orbit',
    signs: [
      { gentle: 0.1, tell: -0.1 },
      { gentle: -0.12, tell: 0.08 },
    ],
    choices: [all('gentle', 0.44), half('tell', 0.8)],
  }),
  'client-calls': grave(['broken-cargo', 'spoiled-cargo'], 'silence', {
    at: 'orbit',
    signs: [
      { fix: 0.1, art: -0.1 },
      { fix: -0.14, art: 0.06 },
    ],
    choices: [all('fix', 0.42, { money: 0.2 }), half('art', 0.8)],
  }),
  shiver: grave(['spoiled-cargo'], 'silence', {
    at: 'orbit',
    signs: [
      { sun: 0.1, blanket: -0.1 },
      { sun: -0.12, blanket: 0.08 },
    ],
    choices: [all('sun', 0.46), half('blanket', 0.78)],
  }),

  'stuck-wing': minor(['stuck-panel'], {
    at: 'orbit',
    signs: [
      { sun: 0.14, spin: -0.12 },
      { sun: -0.14, spin: 0.12 },
    ],
    choices: [
      mild('sun', 0.24, { money: 0.2 }),
      all('spin', 0.54, { ending: 'tumble' }),
      half('leave', 1),
    ],
  }),
  'half-open': minor(['stuck-panel'], {
    at: 'orbit',
    signs: [
      { again: 0.12, thump: -0.12 },
      { again: -0.12, thump: 0.12 },
    ],
    choices: [
      mild('again', 0.22, { money: 0.15 }),
      all('thump', 0.54, { ending: 'tumble' }),
      half('leave', 1),
    ],
  }),
  'dim-cells': minor(['blind-cells'], {
    at: 'orbit',
    signs: [
      { bypass: 0.12, bake: -0.12 },
      { bypass: -0.12, bake: 0.12 },
    ],
    choices: [
      all('bypass', 0.54, { ending: 'silence' }),
      mild('bake', 0.24, { money: 0.2 }),
      half('less', 1),
    ],
  }),
  'thin-soup': minor(['blind-cells'], {
    at: 'orbit',
    signs: [
      { chase: 0.12, nap: -0.1 },
      { chase: -0.14, nap: 0.1 },
    ],
    choices: [all('chase', 0.52, { ending: 'tumble' }), mild('nap', 0.24, { money: 0.15 })],
  }),
  spinning: minor(['lost-direction'], {
    at: 'orbit',
    signs: [
      { magnets: 0.14, kick: -0.12 },
      { magnets: -0.12, kick: 0.12 },
    ],
    choices: [mild('magnets', 0.24, { money: 0.15 }), all('kick', 0.54, { ending: 'tumble' })],
  }),
  'wrong-star': minor(['lost-direction'], {
    at: 'orbit',
    signs: [
      { show: 0.12, sun: -0.1 },
      { show: -0.14, sun: 0.1 },
    ],
    choices: [
      all('show', 0.52, { ending: 'tumble' }),
      mild('sun', 0.24, { money: 0.15 }),
      half('leave', 1),
    ],
  }),
  blurry: minor(['foggy-lens', 'shifted-lens'], {
    at: 'orbit',
    signs: [
      { bake: 0.14, refocus: -0.14 },
      { bake: -0.14, refocus: 0.12 },
    ],
    choices: [
      mild('bake', 0.24, { money: 0.15 }),
      all('refocus', 0.52, { ending: 'silence' }),
      half('art', 1),
    ],
  }),
  'own-foot': minor(['shifted-lens', 'foggy-lens'], {
    at: 'orbit',
    signs: [
      { tap: 0.12, tilt: -0.12 },
      { tap: -0.14, tilt: 0.12 },
    ],
    choices: [
      all('tap', 0.52, { ending: 'silence' }),
      mild('tilt', 0.24, { money: 0.15 }),
      half('crop', 1),
    ],
  }),
  cold: minor(['cold-battery'], {
    at: 'orbit',
    signs: [
      { sun: 0.14, heater: -0.12 },
      { sun: -0.14, heater: 0.12 },
    ],
    choices: [
      mild('sun', 0.24, { money: 0.15 }),
      all('heater', 0.52, { ending: 'silence' }),
      half('nights', 1),
    ],
  }),
  'long-night': minor(['cold-battery'], {
    at: 'orbit',
    signs: [
      { drain: 0.12, nap: -0.1 },
      { drain: -0.14, nap: 0.1 },
    ],
    choices: [all('drain', 0.52, { ending: 'silence' }), mild('nap', 0.24, { money: 0.15 })],
  }),
  rattle: minor(['loose-screws', 'noisy-receiver', 'stiff-joint'], {
    at: 'orbit',
    signs: [
      { shake: 0.12, leave: 0 },
      { shake: -0.12, leave: 0 },
    ],
    choices: [all('shake', 0.54, { ending: 'tumble' }), half('leave', 1)],
  }),
  'free-screw': minor(['loose-screws'], {
    at: 'orbit',
    signs: [
      { catch: 0.12, spin: -0.1 },
      { catch: -0.14, spin: 0.1 },
    ],
    choices: [all('catch', 0.52, { ending: 'silence' }), mild('spin', 0.24, { money: 0.15 })],
  }),
  static: minor(['noisy-receiver'], {
    at: 'orbit',
    signs: [
      { filter: 0.12, loud: -0.12 },
      { filter: -0.12, loud: 0.12 },
    ],
    choices: [
      mild('filter', 0.24, { money: 0.2 }),
      all('loud', 0.54, { ending: 'silence' }),
      half('sell', 1),
    ],
  }),
  'stiff-arm': minor(['stiff-joint'], {
    at: 'orbit',
    signs: [
      { force: 0.12, thaw: -0.12 },
      { force: -0.14, thaw: 0.12 },
    ],
    choices: [
      all('force', 0.52, { ending: 'tumble' }),
      mild('thaw', 0.24, { money: 0.15 }),
      half('hug', 1),
    ],
  }),
  toast: minor(['short-heater'], {
    at: 'orbit',
    signs: [
      { cut: 0.12, low: -0.1 },
      { cut: -0.14, low: 0.1 },
    ],
    choices: [all('cut', 0.52, { ending: 'silence' }), mild('low', 0.24, { money: 0.15 })],
  }),
  sauna: minor(['short-heater'], {
    at: 'orbit',
    signs: [
      { window: 0.12, blink: -0.1 },
      { window: -0.14, blink: 0.12 },
    ],
    choices: [
      all('window', 0.52, { ending: 'tumble' }),
      mild('blink', 0.24, { money: 0.15 }),
      half('leave', 1),
    ],
  }),
};

/** What was broken, for every loss that has a story: the three parts that the crew suspects. */
export interface Case {
  readonly suspects: readonly [string, string, string];
  readonly guilty: string;
  /** Where the readings go wrong: while it shook, in the cold, in the heat, or on its own. */
  readonly trace: 'jump' | 'heat' | 'cold' | 'sink' | 'wobble' | 'spike';
  /** What helps the next time. */
  readonly cure: TestKind | 'crew';
}

export const CASES: Readonly<Record<string, Case>> = {
  'loose-cable': {
    suspects: ['battery', 'radio', 'computer'],
    guilty: 'battery',
    trace: 'jump',
    cure: 'shaking',
  },
  'loose-plug': {
    suspects: ['battery', 'radio', 'panels'],
    guilty: 'radio',
    trace: 'jump',
    cure: 'shaking',
  },
  'hot-radio': {
    suspects: ['radio', 'panels', 'battery'],
    guilty: 'radio',
    trace: 'heat',
    cure: 'vacuum',
  },
  'computer-crash': {
    suspects: ['radio', 'computer', 'battery'],
    guilty: 'computer',
    trace: 'heat',
    cure: 'vacuum',
  },
  'stuck-panel': {
    suspects: ['computer', 'panels', 'battery'],
    guilty: 'panels',
    trace: 'sink',
    cure: 'shaking',
  },
  'lost-direction': {
    suspects: ['steering', 'radio', 'panels'],
    guilty: 'steering',
    trace: 'wobble',
    cure: 'shaking',
  },
  'broken-cargo': {
    suspects: ['cargo', 'battery', 'panels'],
    guilty: 'cargo',
    trace: 'jump',
    cure: 'shaking',
  },
  'spoiled-cargo': {
    suspects: ['radio', 'cargo', 'battery'],
    guilty: 'cargo',
    trace: 'cold',
    cure: 'vacuum',
  },
  'frozen-valve': {
    suspects: ['tank', 'valve', 'nozzle'],
    guilty: 'valve',
    trace: 'cold',
    cure: 'vacuum',
  },
  'cracked-nozzle': {
    suspects: ['nozzle', 'valve', 'tank'],
    guilty: 'nozzle',
    trace: 'spike',
    cure: 'firing',
  },
  'leaking-tank': {
    suspects: ['valve', 'nozzle', 'tank'],
    guilty: 'tank',
    trace: 'sink',
    cure: 'shaking',
  },
  'cracked-pipe': {
    suspects: ['pipe', 'fins', 'computer'],
    guilty: 'pipe',
    trace: 'sink',
    cure: 'crew',
  },
  'loose-strut': {
    suspects: ['pipe', 'strut', 'computer'],
    guilty: 'strut',
    trace: 'wobble',
    cure: 'crew',
  },
  'dead-bolt': {
    suspects: ['computer', 'nozzle', 'bolt'],
    guilty: 'bolt',
    trace: 'spike',
    cure: 'crew',
  },
  'bad-injector': {
    suspects: ['injector', 'bolt', 'fins'],
    guilty: 'injector',
    trace: 'wobble',
    cure: 'crew',
  },
  'cracked-frame': {
    suspects: ['strut', 'battery', 'panels'],
    guilty: 'strut',
    trace: 'cold',
    cure: 'vacuum',
  },
  'stuck-fin': {
    suspects: ['fins', 'computer', 'pump'],
    guilty: 'fins',
    trace: 'wobble',
    cure: 'crew',
  },
  'burnt-computer': {
    suspects: ['pump', 'fins', 'computer'],
    guilty: 'computer',
    trace: 'spike',
    cure: 'crew',
  },
  'lazy-autopilot': {
    suspects: ['computer', 'pump', 'strut'],
    guilty: 'computer',
    trace: 'wobble',
    cure: 'crew',
  },
  'worn-pump': {
    suspects: ['injector', 'pump', 'tank'],
    guilty: 'pump',
    trace: 'sink',
    cure: 'crew',
  },
  'icy-valve': {
    suspects: ['tank', 'pump', 'valve'],
    guilty: 'valve',
    trace: 'cold',
    cure: 'crew',
  },
  'blind-cells': {
    suspects: ['panels', 'radio', 'battery'],
    guilty: 'panels',
    trace: 'sink',
    cure: 'vacuum',
  },
  'foggy-lens': {
    suspects: ['computer', 'camera', 'radio'],
    guilty: 'camera',
    trace: 'heat',
    cure: 'vacuum',
  },
  'shifted-lens': {
    suspects: ['camera', 'computer', 'panels'],
    guilty: 'camera',
    trace: 'jump',
    cure: 'shaking',
  },
  'cold-battery': {
    suspects: ['panels', 'battery', 'radio'],
    guilty: 'battery',
    trace: 'cold',
    cure: 'vacuum',
  },
  'loose-screws': {
    suspects: ['steering', 'computer', 'frame'],
    guilty: 'frame',
    trace: 'jump',
    cure: 'shaking',
  },
  'noisy-receiver': {
    suspects: ['radio', 'receiver', 'battery'],
    guilty: 'receiver',
    trace: 'spike',
    cure: 'vacuum',
  },
  'stiff-joint': {
    suspects: ['arm', 'steering', 'battery'],
    guilty: 'arm',
    trace: 'cold',
    cure: 'vacuum',
  },
  'short-heater': {
    suspects: ['battery', 'computer', 'heater'],
    guilty: 'heater',
    trace: 'heat',
    cure: 'vacuum',
  },
};

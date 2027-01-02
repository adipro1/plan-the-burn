import type { WayAnswer, WayOption } from '../game/company/europa/voyage.ts';

/** What is written over the films of the long way to Jupiter. */

/** To the nearest half, because nobody can fly a third of a dive. */
const halves = (dives: number): string => {
  const near = Math.round(Math.abs(dives) * 2) / 2;
  const whole = Math.floor(near);
  if (near === 0.5) return 'half a dive';
  return `${near > whole ? `${String(whole)}½` : String(whole)} ${near === 1 ? 'dive' : 'dives'}`;
};
const NOTHING = 0.25;
const costs = ({ dives, worst = dives }: WayOption): string => {
  if (worst < NOTHING) return 'Costs no dive';
  if (halves(dives) === halves(worst)) return `Costs about ${halves(dives)}`;
  return `Costs ${dives < NOTHING ? 'nothing' : halves(dives)}, or up to ${halves(worst)}`;
};

export const meetWords = {
  captions: {
    dawn: () => 'Morning over the Earth. Two halves want to be one ship.',
    near: (name: string) => `${name} comes closer. Slower than a snail.`,
    contact: () => 'Click. They hold.',
    first: () => 'First wing out. Look at that!',
    second: () => 'And the second…',
    stuck: () => 'Stuck. Halfway.',
  },
  gap: 'Gap',
  gapUnit: 'm',
  gapValue: (m: number) => (m < 0.05 ? '0' : m < 10 ? m.toFixed(1) : m.toFixed(0)),
} as const;

export const wingWords = {
  captions: {
    out: (who: string) => `${who} goes out along the wing.`,
    pulls: () => 'The hinge is jammed. One good pull.',
    ready: () => 'Everybody hold on to something.',
    shakes: () => 'Shake it!',
    opens: (well: boolean) =>
      well ? 'It moves. It moves!' : 'It moves. Oh. That sounded expensive.',
    whole: (well: boolean) =>
      well
        ? 'Thirty metres from tip to tip.'
        : 'It is out, but one panel stays bent. So it has less power.',
  },
  somebody: 'Somebody',
} as const;

export const leaveWords = {
  captions: {
    letgo: () => 'Everybody lets go.',
    burns: () => 'And push!',
    falls: () => 'Goodbye, Earth.',
    drops: () => 'The tank is empty. Thank you, tank.',
    alone: (name: string) => `Now it is only ${name}, and a very long way.`,
  },
} as const;

export const marsPassWords = {
  captions: {
    comes: () => 'Four months later: Mars.',
    past: (near: boolean) =>
      near
        ? 'Lower than planned. Hold the camera still.'
        : 'Mars bends the way a little. For free.',
    photo: () => '',
    sleeps: (rover: string) => `Somewhere down there sleeps ${rover}.`,
    dusk: (rover: string) => `Down there, ${rover} looks up.`,
    star: () => 'That star is you.',
    away: () => 'On we go.',
  },
  photo: (rover: string, km: string) => `${rover}, from ${km} km. Still there.`,
} as const;

export const homeWords = {
  captions: {
    comes: () => 'Two years later, it comes past home.',
    night: () => 'Down there it is night.',
    coast: (agency: string, lights: 0 | 1 | null) =>
      lights === 0
        ? `And there, on the coast: ${agency}. All dark.`
        : `And there, on the coast: ${agency}.`,
    mina: () => 'One window. That is Mina.',
    lights: (lights: 0 | 1 | null) =>
      lights === 0
        ? 'And now everybody.'
        : lights === 1
          ? 'Mina has asked everybody. Off…'
          : 'Everybody sleeps. Almost everybody.',
    back: () => '…and on again. A whole town winks.',
    saw: (name: string, lights: 0 | 1 | null) =>
      lights === null ? `${name} looks down, and flies on.` : `${name} has seen it.`,
    on: (well: boolean) =>
      well ? 'Right on its line. Goodbye, Earth.' : 'A little off its line. Steering costs fuel.',
  },
} as const;

export const brakeWords = {
  captions: {
    huge: () => 'Almost five years. And there it is.',
    turns: () => 'Engine first. Brake now, or fly past forever.',
    burns: (near: boolean) =>
      near ? 'So near that the radiation bites.' : 'Calm out here. Slow down, slow down.',
    coughs: () => 'It coughs!',
    catches: (key: string) =>
      key === 'again' ? 'Off. Cold start. And… burning!' : 'There! It has found its breath.',
    gasps: () => 'It gasps, and gasps. At last it burns.',
    orbit: () => 'It stays. Jupiter has a new moon.',
  },
  question: {
    says: 'The engine coughs. What now?',
    sign: {
      even: 'It coughs evenly, like a clock. That often passes.',
      rough: 'It coughs without any rhythm. That is not good.',
    } as Readonly<Record<string, string>>,
    options: {
      hold: ['Hold on', 'Keep burning. Maybe it finds its breath'],
      again: ['Start it again', 'Off and on. That works, but takes time'],
    } as Readonly<Record<string, readonly [name: string, price: string]>>,
    timer: 'Time to decide',
    costs,
  },
  away: 'From Jupiter',
  awayUnit: 'km',
  /** In whole thousands, because nobody can read more while it flies. */
  awayValue: (km: number) => (Math.round(km / 1000) * 1000).toLocaleString('en'),
  done: 'Braked',
  paid: ({ dives }: WayAnswer) =>
    dives < NOTHING ? 'It cost no dive.' : `It cost about ${halves(dives)}.`,
} as const;

import type { Dice } from '../rocket/faults.ts';

/**
 * The visit to an asteroid: a slow fall, a touch of a few seconds, and away with what sticks. The
 * ground is a heap of loose stones, so nobody can stand on it. Whoever stays while the arm sinks
 * can lose the craft, and only then.
 */
export interface TouchPlan {
  readonly dice: readonly number[];
  /** 0 to 1: how well the team reads the pictures. */
  readonly skill: number;
}
/** Where: the pond of fine dust or the ridge. Speed at the touch. How long the arm stays. */
export type TouchAsk = 'where' | 'speed' | 'stay';
export type TouchSign = 'pond-loose' | 'pond-firm' | 'crust' | 'dust' | 'sinking' | 'holding';
export interface TouchQuestion {
  readonly ask: TouchAsk;
  /** `note`: g to hope for at the place, cm/s at the touch, or seconds on the ground. */
  readonly options: readonly { readonly key: string; readonly note?: number }[];
  readonly crew: string;
  readonly sign: TouchSign;
}
export interface TouchEnd {
  readonly outcome: 'success' | 'partial' | 'lost';
  readonly story: 'full' | 'little' | 'empty' | 'sank';
  readonly choices: readonly string[];
  /** g of old dust on board. */
  readonly grams: number;
  /** m that the arm went into the ground. */
  readonly depth: number;
}
export interface TouchFlight {
  readonly plan: TouchPlan;
  /** m over the ground against s, for the film. Below 0 the arm is in the ground. */
  readonly path: readonly { readonly t: number; readonly h: number }[];
  /** s at which the arm touches the ground and leaves it, or Infinity. */
  readonly touches: number;
  readonly leaves: number;
  readonly next: TouchQuestion | null;
  readonly end: TouchEnd | null;
}

const DICE = 10;
export const TOUCH = {
  /** m: where the first two questions come. */
  from: 120,
  near: 20,
  /** m/s. */
  sinks: 0.12,
  speed: { slow: 0.05, firm: 0.15 },
  away: 0.4,
  /** s on the ground. */
  stay: { short: 5, long: 10 },
  /** g that count as a good catch. */
  full: 60,
} as const;
/** Whoever stays while it sinks loses it so often. */
const SWALLOWS = 0.5;

/** Everything that is hidden, in one go. Always the same number of dice. */
export const planTouch = (dice: Dice, skill: number): TouchPlan => ({
  dice: Array.from({ length: DICE }, () => Math.round(dice() * 1e4) / 1e4),
  skill,
});

const answered = (said: string | undefined, keys: readonly string[], crew: string) =>
  said === undefined || keys.includes(said) ? said : crew;

/** The visit as far as the player has decided. */
export function flyTouch(plan: TouchPlan, choices: readonly string[]): TouchFlight {
  const [loose = 0, sees = 0, crust = 0, feels = 0, much = 0, swallows = 0, lid = 0] = plan.dice;
  const honest = 0.82 + 0.14 * plan.skill;
  const path: { t: number; h: number }[] = [{ t: 0, h: TOUCH.from }];
  let t = 0;
  let touches = Infinity;
  let leaves = Infinity;
  /** At an even speed to a height, with a point every few seconds. */
  const go = (to: number, speed: number) => {
    const from = path.at(-1)?.h ?? 0;
    const lasts = Math.abs(to - from) / speed;
    const parts = Math.max(1, Math.ceil(lasts / 20));
    for (let i = 1; i <= parts; i++)
      path.push({ t: t + (lasts * i) / parts, h: from + ((to - from) * i) / parts });
    t += lasts;
  };
  const flight = (next: TouchQuestion | null, end: TouchEnd | null): TouchFlight => ({
    plan,
    path,
    touches,
    leaves,
    next,
    end,
  });

  const pondLoose = loose < 0.45;
  const where = answered(choices[0], ['pond', 'ridge'], 'pond');
  if (where === undefined)
    return flight(
      {
        ask: 'where',
        options: [
          { key: 'pond', note: 140 },
          { key: 'ridge', note: 75 },
        ],
        crew: 'pond',
        sign: pondLoose === sees < honest ? 'pond-loose' : 'pond-firm',
      },
      null,
    );
  go(TOUCH.near, TOUCH.sinks);

  const pond = where === 'pond';
  // A crust has to be broken, and dust gives way by itself.
  const hard = crust < (pond ? 0.3 : 0.65);
  const speed = answered(choices[1], ['slow', 'firm'], 'slow');
  if (speed === undefined)
    return flight(
      {
        ask: 'speed',
        options: [
          { key: 'slow', note: 100 * TOUCH.speed.slow },
          { key: 'firm', note: 100 * TOUCH.speed.firm },
        ],
        crew: 'slow',
        sign: hard === feels < honest ? 'crust' : 'dust',
      },
      null,
    );
  const firm = speed === 'firm';
  go(0, firm ? TOUCH.speed.firm : TOUCH.speed.slow);
  touches = t;
  const sinking = pond && pondLoose ? firm || !hard : firm && !hard;
  const early = sinking ? 0.18 : hard && !firm ? 0.01 : 0.05;
  t += 3;
  path.push({ t, h: -early });

  const stay = answered(choices[2], ['short', 'long'], 'short');
  if (stay === undefined)
    return flight(
      {
        ask: 'stay',
        options: [
          { key: 'short', note: TOUCH.stay.short },
          { key: 'long', note: TOUCH.stay.long },
        ],
        crew: 'short',
        // The arm feels it, so this one is always true.
        sign: sinking ? 'sinking' : 'holding',
      },
      null,
    );
  const long = stay === 'long';
  const depth = early * (long ? (sinking ? 4 : 1.6) : 1.25);
  t = touches + TOUCH.stay[long ? 'long' : 'short'];
  path.push({ t, h: -depth });
  const end = (story: TouchEnd['story'], grams: number): TouchEnd => ({
    outcome: story === 'full' ? 'success' : story === 'sank' ? 'lost' : 'partial',
    story,
    choices: [where, speed, stay],
    grams: Math.round(grams),
    depth,
  });
  if (long && sinking && swallows < SWALLOWS) {
    t += 30;
    path.push({ t, h: -2.5 });
    return flight(null, end('sank', 0));
  }
  leaves = t;
  go(60, TOUCH.away);
  // A crust that is only tapped gives nearly nothing.
  const bites = hard && !firm ? 0.12 : sinking ? 1.25 : 1;
  let grams = (pond ? 95 + 90 * much : 48 + 55 * much) * bites * (long ? 1.5 : 1);
  // So much that a stone holds the lid open, and half of it floats away.
  if (long && lid < 0.25) grams *= 0.45;
  return flight(null, end(grams >= TOUCH.full ? 'full' : grams >= 15 ? 'little' : 'empty', grams));
}

/** What comes of it. A question without an answer goes the way that the craft would take. */
export function endTouch(plan: TouchPlan, choices: readonly string[]): TouchEnd {
  const said = [...choices];
  for (;;) {
    const { next, end } = flyTouch(plan, said);
    if (end) return end;
    said.push(next?.crew ?? '');
  }
}

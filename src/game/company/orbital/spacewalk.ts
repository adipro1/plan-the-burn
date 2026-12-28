import { EARTH } from '../../../data/bodies.ts';
import type { Call } from '../../../data/company/astronauts.ts';
import type { Damage } from '../../../data/company/orbital.ts';
import { dipAt } from '../../../sim/meeting.ts';
import type { Astronaut, Fate } from '../astronauts/crew.ts';
import { fateOf, reactionOf } from '../astronauts/react.ts';
import type { Dice } from '../rocket/faults.ts';

/** Ends whose words say that it is repaired. */
const DONE: ReadonlySet<string> = new Set(['clean', 'night', 'glove', 'screw', 'late']);

/**
 * Somebody goes outside to repair something by hand. Air, battery and the Sun are calculated minute
 * by minute from what the body does; the dice are thrown before the hatch opens. As with a meeting,
 * the same plan and the same answers always give the same walk.
 */
export type WalkKind = Damage;
/** The three ways to hold on. */
export type Hold = 'line' | 'hooks' | 'free';
export type WalkChoice = string;

export interface WalkPlan {
  readonly kind: WalkKind;
  readonly person: string;
  /** Who watches from inside. Null: only the ground does. */
  readonly mate: string | null;
  /** 0 to 10 */
  readonly hands: number;
  readonly nerve: number;
  readonly mateHands: number;
  /** 0 calm, 1 beside themselves. */
  readonly stress: number;
  /** Factor on the time that work takes. */
  readonly pace: number;
  /** What this person can do about a screw that does not turn. */
  readonly calls: readonly { readonly call: Call; readonly exact: number }[];
  readonly mortal: boolean;
  /** km */
  readonly altitude: number;
  /** Minutes from the hatch to the next sunset. */
  readonly sunset: number;
  readonly trouble: 'bolt' | 'glove';
  /** What is broken lies further out than the photos have shown. */
  readonly far: boolean;
  readonly dice: readonly number[];
}

/** What is out there: m along the handrails, and minutes of work for steady hands in daylight. */
export const SITES: Readonly<Record<WalkKind, { readonly way: number; readonly work: number }>> = {
  leak: { way: 7, work: 24 },
  antenna: { way: 9, work: 28 },
  telescope: { way: 10, work: 36 },
  wing: { way: 13, work: 33 },
};
export const SUIT = {
  /** g of oxygen, and Wh. */
  air: 178,
  battery: 134,
  /** g of oxygen for one kJ of what the body does. */
  each: 0.0684,
  /** W that a body burns while it waits, climbs and works in a stiff suit. */
  rest: 140,
  climb: 340,
  work: 330,
  /** W for fan, pump and radio, and on the night side for lamp and heated gloves. */
  power: 48,
  lamp: 12,
  heat: 44,
  /** Nobody plans with the last part of either. */
  reserve: 0.12,
  /** g a minute through a cut in the glove. */
  cut: 1.15,
} as const;
/** Minutes for each metre, and how likely somebody loses the grip on the way. */
const HOLDS: Readonly<Record<Hold, { readonly each: number; readonly slip: number }>> = {
  line: { each: 1.15, slip: 0.14 },
  hooks: { each: 1.4, slip: 0.08 },
  free: { each: 0.5, slip: 0.5 },
};
const HATCH = 5;
/** Minutes until the ship has undocked and picked somebody up. */
const FETCH = 40;

export type SectionKey =
  | 'hatch'
  | 'out'
  | 'slip'
  | 'reeled'
  | 'jerk'
  | 'drift'
  | 'thrown'
  | 'caught'
  | 'missed'
  | 'fetched'
  | 'further'
  | 'work'
  | 'bolt'
  | 'loose'
  | 'stuck'
  | 'cut'
  | 'tape'
  | 'night'
  | 'done'
  | 'back'
  | 'snag'
  | 'inside'
  | 'thin'
  | 'ask';
export interface WalkState {
  /** Shares of a full suit. */
  readonly air: number;
  readonly battery: number;
  /** 0 to 1 */
  readonly done: number;
  /** 0 at the hatch, 1 at the place, more at its far end. */
  readonly place: number;
}
export interface WalkSection {
  readonly key: SectionKey;
  /** Minutes since the hatch opened. */
  readonly from: number;
  readonly to: number;
  readonly start: WalkState;
  readonly end: WalkState;
}
export type AskKey = 'line' | 'drift' | 'far' | 'bolt' | 'glove' | 'sun' | 'late';
export interface WalkOption {
  readonly key: WalkChoice;
  /** Minutes that it takes more than the quickest one. */
  readonly minutes: number;
  /** What would be left back at the hatch if nothing else happens. Can be below 0. */
  readonly air: number;
  readonly battery: number;
  /** Known only where hands decide. */
  readonly chance: number | null;
}
export interface WalkCall {
  readonly key: AskKey;
  readonly options: readonly WalkOption[];
  /** What the person does if nobody says anything. */
  readonly crew: WalkChoice;
  /** Somebody says aloud that one of the answers is a bad idea. */
  readonly warns: WalkChoice | null;
}
export interface WalkEnd {
  readonly outcome: 'success' | 'partial' | 'lost';
  readonly fate: Fate;
  /** What it will be remembered for. */
  readonly story:
    | 'clean'
    | 'night'
    | 'glove'
    | 'screw'
    | 'drifted'
    | 'fetched'
    | 'called'
    | 'half'
    | 'late'
    | 'thin';
  readonly minutes: number;
  readonly air: number;
}
export interface WalkFlight {
  readonly plan: WalkPlan;
  readonly hold: Hold;
  readonly sections: readonly WalkSection[];
  readonly next: WalkCall | null;
  readonly end: WalkEnd | null;
}

const share = (x: number) => Math.min(1, Math.max(0, x));

/** Minutes of one orbit, and of the part of it in the shadow of the Earth. */
export function orbitOf(altitude: number): { readonly round: number; readonly night: number } {
  const r = EARTH.radius + altitude;
  const round = (2 * Math.PI * Math.sqrt(r ** 3 / EARTH.mu)) / 60;
  return { round, night: (round * (180 - 2 * dipAt(altitude))) / 360 };
}
/** Whether the Sun is behind the Earth, so many minutes after the hatch has opened. */
export function isDark({ altitude, sunset }: WalkPlan, t: number): boolean {
  const { round, night } = orbitOf(altitude);
  const since = (((t - sunset) % round) + round) % round;
  return since < night;
}

export function planWalk(
  kind: WalkKind,
  one: Astronaut,
  mate: Astronaut | null,
  dice: Dice,
  { mortal = true, altitude = 410 }: { mortal?: boolean; altitude?: number } = {},
): WalkPlan {
  const reaction = reactionOf(one, 'outside', dice);
  const fastest = Math.min(...reaction.calls.map(({ seconds }) => seconds));
  return {
    kind,
    person: one.person,
    mate: mate?.person ?? null,
    hands: one.skills.hands,
    nerve: one.skills.nerve,
    mateHands: mate?.skills.hands ?? 0,
    stress: reaction.stress,
    pace: Math.min(1.45, Math.max(0.8, 1.33 - 0.065 * one.skills.hands + 0.2 * reaction.stress)),
    calls: reaction.calls
      .map(({ call, exact, seconds }) => ({ call, exact, seconds }))
      .toSorted((a, b) => a.seconds - fastest - (b.seconds - fastest))
      .map(({ call, exact }) => ({ call, exact })),
    mortal,
    altitude,
    sunset: 24 + 26 * dice(),
    trouble: dice() < 0.5 ? 'bolt' : 'glove',
    far: dice() < 0.55,
    dice: Array.from({ length: 10 }, dice),
  };
}

/** Everything until the next question, or until the hatch is closed again. */
export function flyWalk(plan: WalkPlan, said: readonly WalkChoice[]): WalkFlight {
  const { way, work } = SITES[plan.kind];
  const sections: WalkSection[] = [];
  const answers = [...said];
  let [t, air, battery, done, place] = [0, SUIT.air as number, SUIT.battery as number, 0, 0];
  let hold: Hold = 'hooks';
  let leak = 0;
  let reach = 1;
  let lamp = false;
  let warned = false;
  let short = 0;
  let tools = true;
  let story: WalkEnd['story'] = 'clean';
  const nervous = 1 + 0.5 * plan.stress;
  const state = (): WalkState => ({
    air: Math.max(0, air / SUIT.air),
    battery: Math.max(0, battery / SUIT.battery),
    done,
    place,
  });
  /** What so many minutes take, g and Wh. */
  const cost = (from: number, minutes: number, watts: number, light: boolean) => {
    let [gas, power] = [0, 0];
    for (let left = minutes; left > 1e-9;) {
      const step = Math.min(1, left);
      const dark = isDark(plan, from + minutes - left + step / 2);
      gas += step * ((watts * nervous * 60 * SUIT.each) / 1000 + leak);
      power += (step / 60) * (SUIT.power + (dark ? SUIT.heat + (light ? SUIT.lamp : 0) : 0));
      left -= step;
    }
    return { gas, power };
  };
  const pass = (
    key: SectionKey,
    minutes: number,
    watts: number,
    more: { readonly done?: number; readonly place?: number } = {},
  ) => {
    const start = state();
    const { gas, power } = cost(t, minutes, watts, true);
    const had = air;
    air -= gas;
    battery -= power;
    // From the moment on which one of the two is empty, every minute counts.
    if (air < 0) short += had > 0 ? minutes * (-air / gas) : minutes;
    else if (battery < 0) short += minutes * Math.min(1, -battery / power) * 0.5;
    const from = t;
    t += minutes;
    done = share(more.done ?? done);
    place = more.place ?? place;
    sections.push({ key, from, to: t, start, end: state() });
  };
  const wayBack = () => way * place * HOLDS[hold].each + 2;
  /** How fast it gets done. Stretched arms, one lamp, or one hand that has to hold on slow it down. */
  const rate = (dark: boolean) =>
    (1 / (work * plan.pace)) * reach * (dark ? 0.72 : 1) * (hold === 'free' ? 0.62 : 1);
  /** What is left at the hatch after so many more minutes of waiting and working. */
  const forecast = (wait: number, share_: number, cut = leak, back = wayBack()) => {
    const before = leak;
    leak = cut;
    const waits = cost(t, wait, SUIT.rest, false);
    let at = t + wait;
    let [gas, power] = [waits.gas, waits.power];
    for (let left = share_; left > 1e-6;) {
      const speed = rate(isDark(plan, at + 0.5));
      const step = Math.min(1, left / speed);
      const one = cost(at, step, SUIT.work, true);
      gas += one.gas;
      power += one.power;
      left -= step * speed;
      at += step;
    }
    const home = cost(at, back, SUIT.climb, true);
    leak = before;
    return {
      minutes: at + back - t,
      air: (air - gas - home.gas) / SUIT.air,
      battery: (battery - power - home.power) / SUIT.battery,
    };
  };
  const option = (
    key: WalkChoice,
    wait: number,
    share_: number,
    more: { readonly cut?: number; readonly back?: number; readonly chance?: number } = {},
  ): WalkOption => ({
    key,
    ...forecast(wait, share_, more.cut, more.back),
    chance: more.chance ?? null,
  });
  const ask = (call: WalkCall): WalkChoice | null => {
    const known = call.options.some(({ key }) => key === answers[0]);
    const now = state();
    // While somebody thinks, the clock hardly moves.
    sections.push({ key: 'ask', from: t, to: t + 0.5, start: now, end: now });
    if (answers.length > 0 && known) return answers.shift() ?? null;
    if (answers.length > 0) throw new Error(`Nobody can answer ${call.key} like that.`);
    waiting = quick(call);
    return null;
  };
  let waiting: WalkCall | null = null;
  const stop = (): WalkFlight => ({ plan, hold, sections, next: waiting, end: null });
  const finish = (): WalkFlight => {
    const outcome = done >= 0.999 ? 'success' : done >= 0.5 ? 'partial' : 'lost';
    const luck = plan.dice[9] ?? 0.5;
    const danger = short > 0 ? Math.min(0.95, 0.3 + short * 0.07) : 0;
    let fate: Fate = 'fine';
    if (danger > 0)
      fate = fateOf(
        { danger, warned, escape: false, spare: plan.mate !== null },
        { skills: { nerve: plan.nerve } },
        plan.mortal,
        () => luck,
      );
    else if (story === 'drifted' || story === 'fetched') fate = plan.nerve > 6 ? 'fine' : 'scared';
    else if (outcome === 'success') fate = 'proud';
    if (danger > 0) story = 'thin';
    // Whatever went well on the way: what is not finished is not repaired.
    else if (DONE.has(story) && outcome !== 'success') story = done >= 0.5 ? 'half' : 'called';
    return {
      plan,
      hold,
      sections,
      next: null,
      end: { outcome, fate, story, minutes: Math.round(t), air: state().air },
    };
  };
  const goHome = (): WalkFlight => {
    const snags = hold === 'line' && (plan.dice[4] ?? 1) < 0.35 && place > 0.8;
    const long = wayBack();
    if (snags) {
      pass('back', long * 0.5, SUIT.climb, { place: place * 0.5 });
      pass('snag', 8, SUIT.work);
      pass('back', long * 0.5, SUIT.climb, { place: 0 });
    } else pass('back', long, SUIT.climb, { place: 0 });
    pass(short > 0 ? 'thin' : 'inside', 2, SUIT.rest);
    return finish();
  };

  pass('hatch', HATCH, SUIT.rest);
  const first = ask({
    key: 'line',
    options: (['line', 'hooks', 'free'] as const).map((key) => {
      hold = key;
      return option(key, way * HOLDS[key].each, 1, { back: way * HOLDS[key].each + 2 });
    }),
    crew: 'hooks',
    warns: 'free',
  });
  if (first === null) return stop();
  hold = first as Hold;
  warned = hold === 'free';

  const slips =
    (plan.dice[0] ?? 1) < HOLDS[hold].slip * (0.85 + plan.stress) + 0.02 * (5 - plan.hands);
  const long = way * HOLDS[hold].each;
  if (slips) {
    pass('out', long * 0.6, SUIT.climb, { place: 0.6 });
    pass('slip', 0.4, SUIT.climb);
    if (hold === 'line') pass('reeled', 4, SUIT.climb);
    else if (hold === 'hooks') pass('jerk', 1.5, SUIT.climb);
    else {
      story = 'drifted';
      let left: WalkChoice[] = ['throw', 'arm'];
      while (left.length > 0) {
        const chances: Record<string, number> = {
          throw: Math.min(0.9, 0.42 + 0.045 * plan.hands - 0.15 * plan.stress),
          arm: Math.min(0.85, plan.mate ? 0.38 + 0.05 * plan.mateHands : 0.3),
        };
        const free = left;
        const what = ask({
          key: 'drift',
          options: free.map((key) => option(key, 4, 0, { chance: chances[key] ?? 0.3 })),
          crew: free[0] ?? 'throw',
          warns: null,
        });
        if (what === null) return stop();
        const luck = plan.dice[what === 'throw' ? 1 : 2] ?? 1;
        const good = luck < (chances[what] ?? 0);
        if (what === 'throw') tools = false;
        if (good) {
          pass(what === 'throw' ? 'thrown' : 'caught', 4, SUIT.climb);
          hold = 'hooks';
          left = [];
          break;
        }
        pass('missed', 3, SUIT.climb);
        left = free.filter((key) => key !== what);
        if (left.length === 0) {
          // The ship undocks and comes after them. That is slow, but it always finds them.
          story = 'fetched';
          pass('fetched', FETCH, SUIT.rest, { place: 0 });
          pass(short > 0 ? 'thin' : 'inside', 2, SUIT.rest);
          return finish();
        }
      }
      if (!tools) return goHome();
    }
    pass('out', long * 0.4, SUIT.climb, { place: 1 });
  } else pass('out', long, SUIT.climb, { place: 1 });

  if (plan.far) {
    const each = 2.6 * HOLDS[hold].each;
    reach = 0.68;
    const stretched = option('reach', 0, 1);
    reach = 1;
    const further = option('further', each, 1, { back: wayBack() + each });
    const what = ask({ key: 'far', options: [stretched, further], crew: 'reach', warns: null });
    if (what === null) return stop();
    if (what === 'reach') reach = 0.68;
    else pass('further', each, SUIT.climb, { place: 1 + 2.6 / way });
  }

  let asked = false;
  let late = false;
  let troubled = false;
  let stops = false;
  /** Works until a share is done, and asks as soon as the Sun goes down or the air gets short. */
  const workTo = (until: number): boolean => {
    for (;;) {
      if (done >= until - 1e-6) return true;
      const dark = isDark(plan, t + 0.01);
      if (dark && !lamp) {
        const { night, round } = orbitOf(plan.altitude);
        const since = (((t - plan.sunset) % round) + round) % round;
        const rest = night - since;
        if (!asked) {
          asked = true;
          const what = ask({
            key: 'sun',
            options: [
              option('light', 0, 1 - done),
              option('wait', rest, 1 - done),
              option('home', 0, 0),
            ],
            crew: 'wait',
            warns: null,
          });
          if (what === null) return false;
          if (what === 'home') {
            stops = true;
            return true;
          }
          lamp = what === 'light';
        }
        if (lamp) {
          if (story === 'clean') story = 'night';
        } else {
          pass('night', rest, SUIT.rest);
          continue;
        }
      }
      if (!late && done > 0.55) {
        const on = option('finish', 0, 1 - done);
        if (Math.min(on.air, on.battery) < SUIT.reserve) {
          late = true;
          const what = ask({
            key: 'late',
            options: [option('home', 0, 0), on],
            crew: 'home',
            warns: 'finish',
          });
          if (what === null) return false;
          if (what === 'home') {
            stops = true;
            return true;
          }
          warned = true;
          story = 'late';
        }
      }
      // Until the light changes, or until this part is done.
      const speed = rate(dark);
      let minutes = (until - done) / speed;
      const { night, round } = orbitOf(plan.altitude);
      const since = (((t - plan.sunset) % round) + round) % round;
      minutes = Math.min(minutes, Math.max(0.05, (dark ? night : round) - since));
      if (!late && done < 0.56) minutes = Math.min(minutes, Math.max(0.05, (0.56 - done) / speed));
      pass('work', minutes, SUIT.work, { done: done + minutes * speed });
    }
  };
  if (!workTo(0.4)) return stop();
  if (stops) return goHome();
  if (!troubled) {
    troubled = true;
    if (plan.trouble === 'bolt') {
      pass('bolt', 1.5, SUIT.work);
      const what = ask({
        key: 'bolt',
        options: plan.calls.map(({ call, exact }) =>
          option(call, SLOW[call], 1 - done, { chance: exact }),
        ),
        crew: plan.calls[0]?.call ?? 'book',
        warns: null,
      });
      if (what === null) return stop();
      const exact = plan.calls.find(({ call }) => call === what)?.exact ?? 0.5;
      const luck = plan.dice[3] ?? 0.5;
      if (story === 'clean') story = 'screw';
      if (luck < exact) pass('loose', SLOW[what as Call], SUIT.work);
      else {
        pass('stuck', SLOW[what as Call] + (luck < exact + (1 - exact) * 0.4 ? 7 : 14), SUIT.work);
        if (what === 'bold') {
          // Pulled too hard. The edge has gone through the glove.
          leak = SUIT.cut * 0.5;
          pass('cut', 0.5, SUIT.rest);
        }
      }
    } else {
      pass('cut', 0.8, SUIT.rest);
      leak = SUIT.cut;
      const what = ask({
        key: 'glove',
        options: [
          option('on', 0, 1 - done),
          option('tape', 7, 1 - done, { cut: SUIT.cut * 0.15 }),
          option('home', 0, 0),
        ],
        crew: 'tape',
        warns: 'on',
      });
      if (what === null) return stop();
      if (story === 'clean') story = 'glove';
      if (what === 'home') return goHome();
      if (what === 'on') warned = true;
      else {
        pass('tape', 7, SUIT.rest);
        leak = SUIT.cut * 0.15;
      }
    }
  }
  if (!workTo(1)) return stop();
  if (!stops) pass('done', 1, SUIT.rest);
  return goHome();
}
/** Minutes that each way to turn a screw takes. */
const SLOW: Readonly<Record<Call, number>> = {
  book: 7,
  hand: 4,
  ear: 3.5,
  head: 5,
  bold: 1.5,
  help: 6,
};

/** Minutes are shown as what they are more than the quickest answer that goes on. */
function quick(call: WalkCall): WalkCall {
  const least = Math.min(...call.options.map(({ minutes }) => minutes));
  return {
    ...call,
    options: call.options.map((one) => ({ ...one, minutes: Math.round(one.minutes - least) })),
  };
}

export const walkChoices = (plan: WalkPlan, said: readonly WalkChoice[]): readonly WalkOption[] =>
  flyWalk(plan, said).next?.options ?? [];

export function endWalk(plan: WalkPlan, said: readonly WalkChoice[]): WalkEnd {
  const { end } = flyWalk(plan, said);
  if (!end) throw new Error('Somebody is still outside.');
  return end;
}

import { Entry, MARS_SOUND, type MarsCraft, type MarsMoment } from '../../../sim/mars/entry.ts';
import type { Dice } from './faults.ts';

/**
 * A landing on Mars: what is hidden, what the player decides on the way down, and what comes of it.
 * As on the Moon all dice are thrown when the plan is made. After that every flight is calculated
 * from the plan and the calls, so the same calls always end the same way.
 *
 * In reality nobody could answer in time: the radio needs many minutes. Here the flight waits.
 */
export const MARS_CRAFT: MarsCraft = {
  shield: 380,
  shell: 520,
  crane: 720,
  rover: 880,
  propellant: 365,
  area: 15.9,
  drag: 1.65,
  lift: 0.24,
  round: 1.1,
  cloth: 225,
  thrust: 21000,
  isp: 225,
  rope: 7.5,
};

export const MARS_SITES = {
  /** How much stronger the wind is than the forecast, m/s, how steep the ground is, how large its stones are, m, and what is to be found. */
  plain: { wind: [0.5, 3.4], slope: [0, 4], stones: 0.3, worth: 1 },
  dunes: { wind: [2, 6], slope: [3, 17], stones: 0.12, worth: 2 },
  river: { wind: [1.2, 5], slope: [1, 10], stones: 0.85, worth: 3 },
} as const;
export type MarsSite = keyof typeof MARS_SITES;

/** m/s at which the parachute opens. */
export const OPENS = { early: 500, book: 410, late: 290 } as const;
export type MarsOpening = keyof typeof OPENS;
export type MarsSurprise = 'lines' | 'shield' | 'radar' | 'swing';
/** What the player says at a call. Plain text, so that it can lie in a save. */
export type MarsChoice = string;

export interface MarsSpot {
  /** Degrees, and the height of the stone that a wheel will meet, m. 0 if it meets none. */
  readonly slope: number;
  readonly stone: number;
  /** What the camera sees from above. */
  readonly seen: { readonly slope: number; readonly stone: number };
}
export interface MarsPlan {
  readonly surprise: MarsSurprise;
  /** How thick the air is, against the forecast, and what the first seconds told about it. */
  readonly air: number;
  readonly feels: 'thin' | 'right' | 'thick';
  /** Pa that the cloth holds. */
  readonly strong: number;
  /** m/s along the flight, one for each place. */
  readonly wind: Readonly<Record<MarsSite, number>>;
  /** The twisted lines turn back by themselves, and what the camera shows. */
  readonly lines: { readonly looks: 'turning' | 'stuck'; readonly frees: boolean };
  /** A second shot throws the shield off, and how many bolts still hold. */
  readonly shield: { readonly looks: 'one' | 'many'; readonly frees: boolean };
  /** Which of the two is wrong about the ground, by how much, m, and what speaks for it. */
  readonly radar: {
    readonly fooled: 'radar' | 'camera';
    readonly by: number;
    readonly looks: 'shield' | 'dust';
  };
  /** m/s to the side that the rover has on its ropes, and what the camera shows. */
  readonly swing: { readonly looks: 'little' | 'much'; readonly speed: number };
  readonly spots: Readonly<Record<MarsSite, readonly MarsSpot[]>>;
  /** m from each spot to the next. */
  readonly gaps: readonly number[];
  /** The wind that the forecast says, m/s. Missing in the trial, where everybody knows it. */
  readonly forecast?: Readonly<Record<MarsSite, number>>;
}
/** Which scouts are at work: the one that photographs the places, and the one that feels the air. */
export interface MarsKnown {
  readonly orbiter: boolean;
  readonly air: boolean;
}

export type MarsAsk = 'site' | 'open' | 'lines' | 'shield' | 'radar' | 'spot' | 'swing';
export interface MarsOption {
  readonly key: MarsChoice;
  /** Seconds of hovering that would be left on the ground, if nothing else goes wrong. */
  readonly left: number | null;
  /** m that the wind carries it away. Only for the parachute. */
  readonly drifts?: number;
  /** km over the ground at which the parachute opens. */
  readonly height?: number;
}
export interface MarsQuestion {
  readonly ask: MarsAsk;
  readonly options: readonly MarsOption[];
  /** What happens by itself if nobody says anything. */
  readonly crew: MarsChoice;
  /** The one thing that can be known about it. */
  readonly sign: string;
  readonly spot: MarsSpot['seen'] | null;
  /** Whoever flies on from here has to take the next place. */
  readonly last: boolean;
  /** m/s */
  readonly wind: number;
}

export type MarsStory =
  | 'soft'
  /** Half good: a wheel is broken, it sits on a stone, or it is far away from everything. */
  | 'bent'
  | 'stuck'
  | 'far'
  /** Lost: too fast, without fuel, or with a torn parachute. */
  | 'crashed'
  | 'empty'
  | 'torn';
export interface MarsEnd {
  readonly outcome: 'success' | 'partial' | 'lost';
  readonly story: MarsStory;
  readonly choices: readonly MarsChoice[];
  readonly site: MarsSite;
  /** 0 to 3: what can be found out there. */
  readonly worth: number;
  /** m/s down and to the side when the wheels touch. */
  readonly fall: number;
  readonly side: number;
  /** Degrees, and the stone under a wheel, m. */
  readonly tilt: number;
  readonly stone: number;
  /** Seconds that it could still have hovered. */
  readonly left: number;
  /** m from the planned place. */
  readonly miss: number;
  /** g, and W/m². */
  readonly push: number;
  readonly heat: number;
}

export interface MarsPart {
  readonly key:
    | 'enter'
    | 'open'
    | 'hang'
    | 'twist'
    | 'free'
    | 'fly'
    | 'hover'
    | 'move'
    | 'sink'
    | 'calm'
    | 'ropes'
    | 'fall';
  readonly from: number;
  readonly to: number;
}
export interface MarsFlight {
  readonly plan: MarsPlan;
  readonly site: MarsSite;
  readonly path: readonly MarsMoment[];
  readonly parts: readonly MarsPart[];
  readonly next: MarsQuestion | null;
  readonly end: MarsEnd | null;
  /** Which of the spots lies below. */
  readonly spot: number;
  /** The wind has carried it further than its fuel can bring it back. */
  readonly far: boolean;
  /** Seconds at which things came off or opened, or Infinity. */
  readonly times: { readonly open: number; readonly bare: number; readonly crane: number };
  readonly torn: boolean;
}

/** A sign is right so often: in the trial, with the scout that knows about it, and without. */
const HONEST = 0.85;
const TOLD = 0.88;
/** The air itself is nearly always read right by the scout that stands in it. */
const FELT = 0.96;
const GUESSED = 0.62;
/**
 * What a wrong answer does: share of the cloth that twisted lines leave, m of the ground that a
 * stuck shield hides, and how much more the fooled eye is wrong. In the trial fuel could make good
 * most of it, so the answers hardly counted. Here it depends on luck, which is part of the plan.
 */
const harmOf = ({ forecast, radar }: MarsPlan) => {
  if (!forecast) return { cloth: 0.5, blind: 58, fooled: 1 };
  const luck = (radar.by - 30) / 32;
  return { cloth: 0.17 - 0.14 * luck, blind: 128 + 50 * luck, fooled: 3.6 };
};
export const HOVERS = 60;
/** The ropes begin here, m. */
const ROPES = 20;
const SLOWS = 2.6;
/** m that the crane can fly back against what the wind did. */
export const BACK = 720;
/** The wheels swallow so much, m/s, and nothing survives so much. */
const TAKES = 1.9;
const BREAKS = 9;
/** A stone that lifts the wheels off the ground, m, and a slope that is too much, degrees. */
export const HIGHEST = 0.45;
export const STEEPEST = 15;

const pick = <T>(list: readonly T[], value: number) =>
  list[Math.min(list.length - 1, Math.floor(value * list.length))] as T;
const round = (value: number, steps: number) => Math.round(value * steps) / steps;

/**
 * Everything that is hidden, in one go. Always the same number of dice, and the same dice always
 * hide the same: scouts only change what can be seen of it. Without `known` it is the trial.
 */
export function planMars(dice: Dice, known?: MarsKnown): MarsPlan {
  const trust = (scout: keyof MarsKnown) => (!known ? HONEST : known[scout] ? TOLD : GUESSED);
  const [ground, sky] = [trust('orbiter'), trust('air')];
  // What the camera sees of a place is wrong by so much.
  const blur = !known ? 1 : known.orbiter ? 0.4 : 1.8;
  const vague = !known || known.orbiter ? 0 : 0.4;
  const surprise = pick(['lines', 'shield', 'radar', 'swing'] as const, dice());
  const air = 0.78 + 0.4 * dice();
  const feels = dice() < (known?.air ? FELT : sky) ? air : 1.96 - air;
  const strong = 520 + 330 * dice();
  const wind = (site: MarsSite, value: number) => {
    const [low, high] = MARS_SITES[site].wind;
    return round(low + (high - low) * value, 1);
  };
  const [a, b, c] = [dice(), dice(), dice()];
  const [turning, frees] = [dice() < 0.5, dice()];
  const [one, bolts] = [dice() < 0.5, dice()];
  const [dusty, by, honest] = [dice() < 0.5, dice(), dice() < ground];
  const [much, speed, seen] = [dice() < 0.5, dice(), dice() < sky];
  const spots = (site: MarsSite): MarsSpot[] =>
    [0, 1, 2].map(() => {
      const [tilt, size, under, dark] = [dice(), dice(), dice(), dice()];
      const { slope, stones } = MARS_SITES[site];
      const steep = slope[0] + (slope[1] - slope[0]) * tilt;
      const stone = stones * size ** 1.3;
      return {
        slope: round(steep, 10),
        stone: under < 0.55 ? round(stone, 100) : 0,
        seen: {
          slope: Math.max(0, Math.round(steep + blur * (2 * dark - 1))),
          stone: round(stone * (1 + vague * (2 * dark - 1)), 20),
        },
      };
    });
  // The order of the dice must stay, or the landings that Adi has tried would change.
  const places = { plain: spots('plain'), dunes: spots('dunes'), river: spots('river') };
  const gaps = [Math.round(26 + 20 * dice()), Math.round(26 + 20 * dice())];
  const winds = { plain: wind('plain', a), dunes: wind('dunes', b), river: wind('river', c) };
  const off = [dice(), dice(), dice()].map((value) => (2 * value - 1) * (known?.air ? 0.3 : 2.2));
  const said = (site: MarsSite, i: number) => Math.max(0.1, round(winds[site] + (off[i] ?? 0), 10));
  return {
    surprise,
    air: round(air, 1000),
    feels: feels < 0.91 ? 'thin' : feels > 1.05 ? 'thick' : 'right',
    strong: Math.round(strong),
    wind: winds,
    lines: { looks: turning ? 'turning' : 'stuck', frees: frees < (turning ? sky : 0.2) },
    shield: { looks: one ? 'one' : 'many', frees: bolts < (one ? ground : 0.25) },
    radar: {
      fooled: dusty === honest ? 'camera' : 'radar',
      by: Math.round(30 + 32 * by),
      looks: dusty ? 'dust' : 'shield',
    },
    swing: {
      looks: much === seen ? 'much' : 'little',
      speed: round(much ? 1.7 + 1.1 * speed : 0.2 + 0.5 * speed, 100),
    },
    spots: places,
    gaps,
    ...(known && {
      forecast: { plain: said('plain', 0), dunes: said('dunes', 1), river: said('river', 2) },
    }),
  };
}

/** The same flight as far as anybody can know. It says what an answer costs. */
const hoped = (plan: MarsPlan, opened: boolean): MarsPlan => ({
  ...plan,
  // Before the parachute is open nobody knows what will go wrong, so nothing on the screen may tell.
  ...(!opened && plan.forecast && { surprise: 'swing' as const }),
  // On the parachute the wind can be felt.
  wind: opened ? plan.wind : (plan.forecast ?? plan.wind),
  air: opened ? plan.air : { thin: 0.84, right: 0.98, thick: 1.12 }[plan.feels],
  strong: 1e9,
  lines: { ...plan.lines, frees: true },
  shield: { ...plan.shield, frees: true },
  radar: { ...plan.radar, by: 0 },
  swing: { ...plan.swing, speed: 0 },
});

/** Plans the landing until the answers run out. */
class Run {
  readonly plan: MarsPlan;
  readonly choices: readonly MarsChoice[];
  readonly parts: MarsPart[] = [];
  readonly flight = new Entry(MARS_CRAFT);
  readonly times = { open: Infinity, bare: Infinity, crane: Infinity };
  site: MarsSite = 'plain';
  spot = 0;
  asked = 0;
  torn = false;
  miss = 0;
  /** m that the wind did while it hung on its parachute. */
  blown = 0;
  next: MarsQuestion | null = null;
  end: MarsEnd | null = null;
  #begun = 0;
  /** When cloth or shield changed on the parachute. */
  readonly #marks: { readonly t: number; readonly whole: number; readonly shielded: boolean }[] =
    [];
  /** A look ahead asks nothing. */
  readonly #peeks: boolean;

  constructor(plan: MarsPlan, choices: readonly MarsChoice[], peeks = false) {
    this.plan = plan;
    this.choices = choices;
    this.#peeks = peeks;
  }

  part(key: MarsPart['key']): void {
    const { t } = this.flight;
    if (t > this.#begun) this.parts.push({ key, from: this.#begun, to: t });
    this.#begun = t;
  }

  /** The answer to a call, or null when it has not been given yet. */
  ask(ask: MarsAsk, keys: readonly MarsChoice[], crew: MarsChoice, sign = ''): MarsChoice | null {
    const said = this.choices[this.asked];
    this.asked += 1;
    if (said !== undefined) return keys.includes(said) ? said : crew;
    if (this.#peeks) return crew;
    this.next = {
      ask,
      crew,
      sign,
      options: keys.map((key) => this.#look(ask, key)),
      spot: ask === 'spot' ? (this.plan.spots[this.site][this.spot]?.seen ?? null) : null,
      last: ask === 'spot' && this.spot === 1,
      wind: (ask === 'open' ? (this.plan.forecast ?? this.plan.wind) : this.plan.wind)[this.site],
    };
    return null;
  }

  /** What an answer costs, as far as anybody can know. */
  #look(ask: MarsAsk, key: MarsChoice): MarsOption {
    if (ask === 'site') return { key, left: null };
    // Whoever hopes that it goes well by itself has to see what is lost if it does not.
    const then = new Run(hoped(this.plan, ask !== 'open'), [...this.choices, key], true);
    then.play();
    const { flight, times } = then;
    const left = then.end?.outcome === 'lost' || flight.dry ? 0 : flight.hover;
    if (ask !== 'open') return { key, left };
    const height = (flight.path.find(({ t }) => t >= times.open)?.h ?? 0) / 1000;
    return { key, left, drifts: Math.abs(then.blown), height };
  }

  play(): this {
    const { plan, flight, times } = this;
    const { surprise } = plan;
    const harm = harmOf(plan);
    const site = this.ask('site', ['plain', 'dunes', 'river'], 'plain') as MarsSite | null;
    if (!site) return this;
    this.site = site;
    flight.air = plan.air;
    // The question comes a little before the first of the three moments.
    flight.enter(({ speed }) => speed < OPENS.early + 25);
    this.part('enter');
    const how = this.ask('open', ['early', 'book', 'late'], 'book', plan.feels);
    if (!how) return this;
    flight.enter(({ speed }) => speed < OPENS[how as MarsOpening]);
    this.part('enter');
    flight.wind = plan.wind[site];
    times.open = flight.t;
    // A cloth that opens faster than sound beats like a flag, and that pulls the harder.
    const beats = (flight.speed / MARS_SOUND / 1.75) ** 1.3;
    if (surprise === 'lines') flight.whole = 0.5;
    flight.open(plan.strong / beats);
    this.torn = flight.pull > plan.strong / beats;
    this.#mark();
    flight.hang(5);
    this.part('open');
    if (this.#hits('hang')) return this;
    if (surprise === 'lines' && !this.torn) {
      const said = this.ask('lines', ['wait', 'spin'], 'wait', plan.lines.looks);
      if (!said) return this;
      flight.hang(said === 'spin' ? 4 : 7);
      // The small engines turn the whole craft, and what they burn is missing later.
      if (said === 'spin') flight.propellant -= 55;
      flight.whole = said === 'spin' || plan.lines.frees ? 1 : harm.cloth;
      this.#mark();
      flight.hang(3);
      this.part('twist');
      if (this.#hits('hang')) return this;
    }
    let blind = false;
    if (surprise === 'shield') {
      const said = this.ask('shield', ['again', 'shake'], 'again', plan.shield.looks);
      if (!said) return this;
      flight.hang(said === 'again' ? 4 : 8);
      if (said === 'shake') flight.propellant -= 48;
      blind = said === 'again' && !plan.shield.frees;
      if (!blind) this.#bare();
      flight.hang(3);
      this.part('free');
    } else this.#bare();
    if (this.#hits('hang')) return this;
    flight.hang(400, (one) => one.low(SLOWS, HOVERS));
    this.part('hang');
    if (this.#hits('hang')) return this;
    this.blown = this.#drift();
    if (blind) {
      // The engines burn it off at last, but until then nobody has measured the ground.
      flight.wrong = harm.blind;
      this.#bare();
    }
    if (surprise === 'radar') {
      const said = this.ask('radar', ['radar', 'camera'], 'radar', plan.radar.looks);
      if (!said) return this;
      // The radar follows the falling shield and stops too high. The camera thinks that it is higher.
      if (said === plan.radar.fooled)
        flight.wrong = harm.fooled * (said === 'radar' ? -1.4 : 1) * plan.radar.by;
    }
    times.crane = flight.t;
    flight.release();
    const back = Math.max(-BACK, Math.min(BACK, -this.blown));
    this.miss = Math.abs(this.blown + back);
    const ahead = 60 + Math.max(0, flight.vx) * 6;
    flight.fly({ x: flight.x + ahead + back, h: HOVERS, slows: SLOWS, sees: 38 });
    if (flight.wrong < 0) {
      flight.wrong = 0;
      flight.fly({ x: flight.x, h: HOVERS, slows: 0.9 });
    }
    flight.wrong = 0;
    this.part('fly');
    if (this.#hits('fall')) return this;
    flight.stay(3);
    this.part('hover');
    // There is no fuel for a fourth place, so the third one is taken without a question.
    while (this.spot < 2) {
      const said = this.ask('spot', ['take', 'move'], 'take');
      if (!said) return this;
      if (said === 'take') break;
      flight.fly({ x: flight.x + (plan.gaps[this.spot] ?? 60), h: HOVERS, slows: SLOWS });
      this.spot += 1;
      this.part('move');
      if (this.#hits('fall')) return this;
      flight.stay(2);
      this.part('hover');
    }
    flight.lower(ROPES, 4, false);
    this.part('sink');
    if (this.#hits('fall')) return this;
    let side = 0;
    if (surprise === 'swing') {
      flight.lower(ROPES - 4, 0.75, true);
      this.part('ropes');
      if (this.#hits('fall')) return this;
      const said = this.ask('swing', ['down', 'calm'], 'down', plan.swing.looks);
      if (!said) return this;
      side = plan.swing.speed;
      if (said === 'calm') {
        flight.stay(9);
        side *= 0.15;
        this.part('calm');
      }
    }
    flight.lower(0, 0.75, true);
    if (flight.dry) flight.fall();
    this.part('ropes');
    this.#stand(side);
    return this;
  }

  #mark(): void {
    const { t, whole, shielded } = this.flight;
    this.#marks.push({ t, whole, shielded });
  }
  #bare(): void {
    this.flight.shielded = false;
    this.times.bare = this.flight.t;
    this.#mark();
  }
  /** m that the wind has carried it since the parachute opened. */
  #drift(): number {
    const { path, craft } = this.flight;
    const calm = new Entry(craft);
    // The same fall without any wind.
    const open = path.find(({ t }) => t >= this.times.open);
    if (!open) return 0;
    Object.assign(calm, { t: open.t, x: open.x, h: open.h, vx: open.vx, vh: open.vh });
    calm.air = this.plan.air;
    calm.opened = open.t;
    if (this.plan.forecast) {
      // Twisted lines and a stuck shield take as long as they did, or their delay would count as wind.
      for (const { t, whole, shielded } of this.#marks) {
        calm.hang(t - calm.t);
        Object.assign(calm, { whole, shielded });
      }
      calm.hang(this.flight.t - calm.t);
      return this.flight.x - calm.x;
    }
    // The trial measures it more roughly, and stays as Adi has tried it.
    calm.whole = this.flight.whole;
    calm.shielded = this.flight.shielded;
    calm.hang(this.flight.t - open.t);
    return this.flight.x - calm.x;
  }

  /** Whether it hit the ground, or will, before anybody could choose. */
  #hits(key: 'hang' | 'fall'): boolean {
    const { flight } = this;
    if (!flight.down && !flight.dry) return false;
    flight.fall();
    this.part(key);
    this.#stand(0);
    return true;
  }

  #stand(swings: number): void {
    const { flight, plan, site, torn } = this;
    const last = flight.path.at(-1);
    const [fall, moves] = [Math.abs(last?.vh ?? 0), Math.abs(last?.vx ?? 0)];
    const side = Math.max(moves, swings);
    const far = this.miss > 0;
    const { slope = 0, stone = 0 } = plan.spots[far ? 'plain' : site][this.spot] ?? {};
    // A swinging rover comes down on two wheels, and a steep place makes it slide.
    const hard = fall > TAKES || side > 1.3;
    const story: MarsStory =
      fall > BREAKS || side > BREAKS
        ? torn
          ? 'torn'
          : flight.dry
            ? 'empty'
            : 'crashed'
        : hard
          ? 'bent'
          : stone > HIGHEST || slope > STEEPEST
            ? 'stuck'
            : far
              ? 'far'
              : 'soft';
    const outcome = story === 'soft' ? 'success' : LOST.has(story) ? 'lost' : 'partial';
    const worth = outcome === 'lost' || far ? 0 : MARS_SITES[site].worth;
    this.end = {
      outcome,
      story,
      choices: this.choices.slice(0, this.asked),
      site,
      worth: outcome === 'success' ? worth : Math.min(1, worth),
      fall,
      side,
      tilt: slope + Math.atan(stone / 2.6) * 57.3,
      stone,
      left: flight.hover,
      miss: this.miss,
      push: Math.max(...flight.path.filter(({ t }) => t < this.times.open).map((one) => one.push)),
      heat: Math.max(...flight.path.map((one) => one.heat)),
    };
  }
}
const LOST: ReadonlySet<MarsStory> = new Set(['crashed', 'empty', 'torn']);

/** The last landing of each plan: the page and the film ask for the same one after each answer. */
const known = new WeakMap<MarsPlan, { readonly said: string; readonly flight: MarsFlight }>();

/** The landing as far as the player has decided. */
export function flyMars(plan: MarsPlan, choices: readonly MarsChoice[]): MarsFlight {
  const said = choices.join();
  const before = known.get(plan);
  if (before?.said === said) return before.flight;
  const made = fly(plan, choices);
  known.set(plan, { said, flight: made });
  return made;
}
function fly(plan: MarsPlan, choices: readonly MarsChoice[]): MarsFlight {
  const run = new Run(plan, choices).play();
  const { flight, parts, next, end, site, spot, times, torn } = run;
  return { plan, site, path: flight.path, parts, next, end, spot, far: run.miss > 0, times, torn };
}

/** What comes of it. A call without an answer goes the way that the crew would take. */
export function endMars(plan: MarsPlan, choices: readonly MarsChoice[]): MarsEnd {
  const said = [...choices];
  for (;;) {
    const { next, end } = flyMars(plan, said);
    if (end) return end;
    said.push(next?.crew ?? '');
  }
}

import {
  Descent,
  type Feet,
  type Lander,
  type Moment,
  climb,
  inOrbit,
  standAfter,
} from '../../../sim/moon/descent.ts';
import { massAfter, moonWay } from '../../../sim/moon/way.ts';
import type { Dice } from './faults.ts';

/**
 * A landing on the Moon: what is hidden, what the player decides, and what comes of it. All dice are
 * thrown when the plan is made. After that every flight is calculated from the plan and the calls, so
 * the same calls always end the same way. The robot of part 9 and the crew of the finale fly the
 * same calculation with another craft.
 */
export type MoonCraftKey = 'robot' | 'crew';
interface MoonCraft {
  readonly lander: Lander;
  readonly feet: Feet;
  /** m/s that the legs swallow, and that nothing survives. */
  readonly takes: number;
  readonly breaks: number;
  /** The upper half that flies back up. Only people need one. */
  readonly upper: Lander | null;
  /** The stage that pushes it out of the orbit round the Earth, and brakes it at the Moon. */
  readonly tug: { readonly isp: number; readonly dry: number; readonly brakes: boolean };
}
export const MOON_CRAFTS: Readonly<Record<MoonCraftKey, MoonCraft>> = {
  /** With a rover of 30 kg on board. */
  robot: {
    lander: { dry: 395, propellant: 388, thrust: 2400, least: 0.15, isp: 318 },
    feet: { reach: 1.35, middle: 0.95 },
    takes: 3.5,
    breaks: 7,
    upper: null,
    tug: { isp: 340, dry: 110, brakes: false },
  },
  /** Two people. `dry` is the lower half with the full upper half on top of it. */
  crew: {
    lander: { dry: 2010, propellant: 2090, thrust: 12500, least: 0.12, isp: 318 },
    feet: { reach: 3.1, middle: 2.3 },
    takes: 3.5,
    breaks: 7,
    upper: { dry: 640, propellant: 580, thrust: 4600, least: 1, isp: 311 },
    tug: { isp: 340, dry: 900, brakes: true },
  },
};

export const SITES = {
  /** m that the map may be wrong, how good the ground is, and what can be found there. */
  plain: { map: 45, slope: [0, 5], stones: 0.28, shade: 0.1, worth: 1 },
  crater: { map: 420, slope: [2, 14], stones: 0.5, shade: 0.28, worth: 3 },
  tube: { map: 160, slope: [1, 9], stones: 0.85, shade: 0.18, worth: 2 },
} as const;
export type MoonSite = keyof typeof SITES;

/** Share of the full thrust that the computer plans with. */
export const BRAKES = { late: 1, book: 0.85, early: 0.62 } as const;
export type MoonBrake = keyof typeof BRAKES;
export type MoonSurprise = 'alarm' | 'radar' | 'boulders' | 'dust';
/** What the player says at a call. Plain text, so that it can lie in a save. */
export type MoonChoice = string;

export interface MoonSpot {
  /** Degrees, and the height of the stone that a foot will meet, m. 0 if it meets none. */
  readonly slope: number;
  readonly stone: number;
  /** What the camera sees from above. Low light hides things. */
  readonly seen: { readonly slope: number; readonly stone: number };
}

export interface MoonPlan {
  readonly craft: MoonCraftKey;
  readonly surprise: MoonSurprise;
  /** How the engine ran on arrival, and the share of its thrust that it will give. */
  readonly engine: { readonly looks: 'strong' | 'weak'; readonly strength: number };
  /** The computer reports trouble. `stops` means that it will switch the engine off later. */
  readonly alarm: { readonly looks: 'once' | 'again'; readonly stops: boolean };
  /** The ground is so much higher than on the map, m. */
  readonly ground: Readonly<Record<MoonSite, number>>;
  readonly spots: Readonly<Record<MoonSite, readonly MoonSpot[]>>;
  /** m from each spot to the next. */
  readonly gaps: readonly number[];
  /** m/s to the side that nobody sees in the dust, and what the last picture showed. */
  readonly drift: number;
  readonly drifts: 'still' | 'aside';
  /** kg that are not in the tank any more when the landing begins. */
  readonly spilt?: number;
}

export type MoonAsk = 'site' | 'brake' | 'alarm' | 'radar' | 'spot' | 'dust';
export interface MoonOption {
  readonly key: MoonChoice;
  /** Seconds of hovering that would be left on the ground after this, if nothing else goes wrong. */
  readonly left: number | null;
  /** km that it lands too far on if the engine gives a fifth less. Only for the brakes. */
  readonly misses?: number;
}
export interface MoonQuestion {
  readonly ask: MoonAsk;
  readonly options: readonly MoonOption[];
  /** What happens by itself if nobody says anything. */
  readonly crew: MoonChoice;
  /** What can be known, for the words around it. */
  readonly engine: MoonPlan['engine']['looks'];
  readonly alarm: MoonPlan['alarm']['looks'];
  readonly drifts: MoonPlan['drifts'];
  /** m that the map may be wrong here. */
  readonly map: number;
  /** The place below, as the camera sees it. */
  readonly spot: MoonSpot['seen'] | null;
  /** Degrees that it would lean there if a foot meets the largest stone, and that the legs take. */
  readonly leans: number;
  readonly most: number;
}

export type MoonStory =
  | 'soft'
  /** Half good: it leans, lies on its side, broke a leg, is far away, or turned back. */
  | 'tilted'
  | 'lies'
  | 'hard'
  | 'far'
  | 'aborted'
  /** Lost. */
  | 'crashed'
  | 'empty';

export interface MoonEnd {
  readonly outcome: 'success' | 'partial' | 'lost';
  readonly story: MoonStory;
  readonly choices: readonly MoonChoice[];
  /** Where it stands, or null if that is not one of the three places. */
  readonly site: MoonSite | null;
  /** 0 to 3: what can be found out there. */
  readonly worth: number;
  /** m/s down and to the side at the contact. */
  readonly fall: number;
  readonly side: number;
  /** Degrees. */
  readonly tilt: number;
  /** Seconds that it could still have hovered. */
  readonly left: number;
  /** km from the planned place. */
  readonly miss: number;
  /** For people: the upper half can start from here and reaches its orbit. */
  readonly returns: boolean;
}

/** One piece of the flight, for the film. Seconds of the flight. */
export interface MoonPart {
  readonly key:
    'brake' | 'stopped' | 'look' | 'over' | 'hover' | 'move' | 'hold' | 'sink' | 'climb';
  readonly from: number;
  readonly to: number;
}
export interface MoonFlight {
  readonly plan: MoonPlan;
  readonly site: MoonSite | null;
  readonly path: readonly Moment[];
  readonly parts: readonly MoonPart[];
  readonly next: MoonQuestion | null;
  readonly end: MoonEnd | null;
  /** Which of the spots lies below. */
  readonly spot: number;
  /** It has flown past the place that the plan was made for. */
  readonly far: boolean;
}

/** A sign is right so often. */
const HONEST = 0.85;
/** Where the braking ends and where it stops to look, m. */
const GATE = { h: 2200, vh: -45, vx: 75 } as const;
export const HOVERS = 100;
/** Seconds from there to the place where it hovers. */
const OVER = 80;
/** The dust hides the ground from here on, m. */
export const DUSTY = 18;
const ALARM = 9500;
/** The radar loses the ground at this speed, m/s. */
const RADAR = 420;
const STOPS = { later: 11, now: 3 } as const;
/** Further than this is another place, km. */
const NEAR = 5;
const LEANS = 15;
const DEGREE = Math.PI / 180;
/** Degrees that a craft would lean on such a place with a foot on the stone. */
const worst = (feet: Feet, { slope, stone }: MoonSpot['seen']): number =>
  standAfter(feet, { slope: slope * DEGREE, stone, side: 0, fall: 0 }).tilt / DEGREE;

const pick = <T>(list: readonly T[], value: number) =>
  list[Math.min(list.length - 1, Math.floor(value * list.length))] as T;
const round = (value: number, steps: number) => Math.round(value * steps) / steps;

const ground = (value: number, most: number) => Math.round((value * 2 - 1) * most);

/** Everything that is hidden, in one go. Always the same number of dice. */
export function planMoon(dice: Dice, craft: MoonCraftKey = 'robot', skill = 0): MoonPlan {
  const surprise = pick(['alarm', 'radar', 'boulders', 'dust'] as const, dice());
  const weak = dice() < 0.35;
  const [seen, how, again, stops] = [dice(), dice(), dice() < 0.5, dice()];
  const [a, b, c] = [dice(), dice(), dice()];
  const spots = (site: MoonSite): MoonSpot[] =>
    [0, 1, 2].map((i) => {
      const [tilt, size, under, dark, more] = [dice(), dice(), dice(), dice(), dice()];
      const { slope, stones, shade } = SITES[site];
      const steep = slope[0] + (slope[1] - slope[0]) * tilt;
      const field = surprise === 'boulders' && i === 0;
      const stone = field ? 0.7 + 0.5 * size : stones * size ** 1.4;
      const hides = dark < shade;
      return {
        slope: round(steep, 10),
        stone: under < (field ? 0.8 : 0.4) || hides ? round(hides ? stone + 0.25 : stone, 100) : 0,
        seen: { slope: Math.max(0, Math.round(steep + 2 * more - 1)), stone: round(stone, 20) },
      };
    });
  const moving = dice();
  const still = dice() < HONEST;
  const drift = moving < 0.5 ? 0.25 * dice() : 0.9 + 0.9 * dice();
  return {
    craft,
    surprise,
    engine: {
      looks: weak && seen < HONEST ? 'weak' : 'strong',
      strength: round(weak ? 0.74 + 0.08 * how : 0.97 + 0.05 * how, 1000),
    },
    alarm: { looks: again ? 'again' : 'once', stops: stops < (again ? 0.7 : 0.12) },
    ground: {
      plain: ground(a, SITES.plain.map),
      crater: ground(b, SITES.crater.map),
      tube: ground(c, SITES.tube.map),
    },
    spots: { plain: spots('plain'), crater: spots('crater'), tube: spots('tube') },
    gaps: [Math.round(60 + 60 * dice()), Math.round(60 + 60 * dice())],
    // A good pilot feels a drift that the eyes cannot see.
    drift: round(drift * (1 - 0.06 * Math.min(10, Math.max(0, skill))), 100),
    drifts: moving < 0.5 === still ? 'still' : 'aside',
  };
}

/** The same flight if nothing hidden were there. It says what an answer costs. */
const wished = (plan: MoonPlan): MoonPlan => ({
  ...plan,
  engine: { ...plan.engine, strength: 1 },
  alarm: { ...plan.alarm, stops: false },
  ground: { plain: 0, crater: 0, tube: 0 },
  drift: 0,
});

/** The last two kilometres, down to the place where it hovers. */
const over = (flight: Descent): Descent =>
  flight.approach({ h: HOVERS, vh: 0, vx: 0 }, flight.timeTo(HOVERS, OVER));

/** Plans the landing until the answers run out. */
class Run {
  readonly plan: MoonPlan;
  readonly choices: readonly MoonChoice[];
  readonly parts: MoonPart[] = [];
  readonly craft: MoonCraft;
  flight: Descent;
  asked = 0;
  site: MoonSite | null = null;
  spot = 0;
  next: MoonQuestion | null = null;
  end: MoonEnd | null = null;
  /** It is flying back up. */
  back = false;
  #begun = 0;
  /** Whether this run may look ahead. A look ahead asks nothing. */
  readonly #peeks: boolean;

  constructor(plan: MoonPlan, choices: readonly MoonChoice[], peeks = false) {
    this.plan = plan;
    this.choices = choices;
    this.#peeks = peeks;
    this.craft = MOON_CRAFTS[plan.craft];
    const { lander } = this.craft;
    const propellant = lander.propellant - (plan.spilt ?? 0);
    this.flight = new Descent({ ...lander, propellant }, { strength: plan.engine.strength });
  }

  part(key: MoonPart['key']): void {
    const { t } = this.flight;
    if (t > this.#begun) this.parts.push({ key, from: this.#begun, to: t });
    this.#begun = t;
  }

  /** The answer to a call, or null when it has not been given yet. */
  ask(ask: MoonAsk, keys: readonly MoonChoice[], crew: MoonChoice): MoonChoice | null {
    const said = this.choices[this.asked];
    this.asked += 1;
    if (said !== undefined) return keys.includes(said) ? said : crew;
    // A look ahead goes on to the ground, the way that the crew would take.
    if (this.#peeks) return crew;
    const site = this.site ?? 'plain';
    const spot = ask === 'spot' ? (this.plan.spots[site][this.spot]?.seen ?? null) : null;
    this.next = {
      ask,
      crew,
      options: keys.map((key) => this.#look(ask, key)),
      engine: this.plan.engine.looks,
      alarm: this.plan.alarm.looks,
      drifts: this.plan.drifts,
      map: SITES[site].map,
      spot,
      leans: spot ? worst(this.craft.feet, spot) : 0,
      most: LEANS,
    };
    return null;
  }

  /** What an answer costs, as far as anybody can know. */
  #look(ask: MoonAsk, key: MoonChoice): MoonOption {
    if (ask === 'site' || key === 'abort') return { key, left: null };
    const hopes = wished(this.plan);
    // What has happened already is known: the engine up to here, and how high the ground is.
    const then = new Run(
      ask === 'brake' ? hopes : { ...hopes, engine: this.plan.engine },
      [...this.choices, key],
      true,
    );
    then.play();
    const left = then.flight.dry ? 0 : then.flight.hover;
    if (ask !== 'brake') return { key, left };
    const weaker = { ...hopes, engine: { ...hopes.engine, strength: 0.8 } };
    const less = new Run(weaker, [...this.choices, key], true);
    less.play();
    return { key, left, misses: Math.max(0, less.flight.x - then.flight.x) / 1000 };
  }

  play(): this {
    const { plan, flight } = this;
    const { surprise } = plan;
    const site = this.ask('site', ['plain', 'crater', 'tube'], 'plain') as MoonSite | null;
    if (!site) return this;
    this.site = site;
    const how = this.ask('brake', ['late', 'book', 'early'], 'book') as MoonBrake | null;
    if (!how) return this;
    const most = BRAKES[how];
    if (surprise === 'alarm') {
      flight.steer(GATE, most, ({ h }) => h < ALARM);
      this.part('brake');
      const back = this.#canClimb() ? ['abort'] : [];
      const said = this.ask('alarm', ['go', 'restart', ...back], 'go');
      if (!said) return this;
      if (said === 'abort') return this.#climb();
      if (said === 'restart') {
        flight.fall(STOPS.now);
        this.part('stopped');
      } else if (plan.alarm.stops) {
        flight.steer(GATE, most, ({ h }) => h < 4200);
        this.part('brake');
        flight.fall(STOPS.later);
        this.part('stopped');
      }
    }
    if (surprise === 'radar') {
      flight.steer(GATE, most, ({ vx }) => vx < RADAR);
      this.part('brake');
      const said = this.ask('radar', ['trust', 'look'], 'trust');
      if (!said) return this;
      if (said === 'look') {
        flight.upright(9);
        this.part('look');
      } else flight.wrong = plan.ground[site];
    }
    flight.steer(GATE, most);
    this.part('brake');
    this.#over();
    // Whoever trusted the map may be much too high. The last part shows it.
    flight.wrong = 0;
    if (!flight.down && flight.h > HOVERS * 1.3)
      flight.approach({ h: HOVERS, vh: 0, vx: 0 }, flight.timeTo(HOVERS, 16));
    this.part('over');
    if (this.#lost()) return this;
    flight.upright(3, 0);
    this.part('hover');
    while (this.spot < 3) {
      const last = this.spot === 2;
      const back = this.craft.upper ? ['abort'] : [];
      const said = this.ask('spot', last ? ['take', ...back] : ['take', 'move', ...back], 'take');
      if (!said) return this;
      if (said === 'abort') return this.#climb();
      if (said === 'take') break;
      const far = plan.gaps[this.spot] ?? 80;
      flight.approach({ x: flight.x + far, h: HOVERS * 0.8, vh: 0, vx: 0 }, 3.2 * Math.sqrt(far));
      this.spot += 1;
      this.part('move');
      if (this.#lost()) return this;
      flight.upright(3, 0);
      this.part('hover');
    }
    if (surprise === 'dust') {
      flight.sink(DUSTY);
      this.part('sink');
      if (this.#lost()) return this;
      const said = this.ask('dust', ['down', 'hold'], 'down');
      if (!said) return this;
      flight.drift = plan.drift;
      if (said === 'hold') {
        flight.upright(9, 0);
        flight.drift *= 0.2;
        this.part('hold');
      }
    }
    flight.sink();
    this.part('sink');
    this.#stand();
    return this;
  }

  #over(): void {
    over(this.flight);
  }

  /** Whether it hit the ground, or will, before anybody could choose. */
  #lost(): boolean {
    const { flight } = this;
    if (!flight.down && !flight.dry) return false;
    flight.fall(200);
    this.part('sink');
    this.#stand();
    return true;
  }

  #upper(): Descent {
    const { flight, craft } = this;
    if (!craft.upper) return Object.assign(new Descent(craft.lander), { ...flight, path: [] });
    const up = new Descent(craft.upper, { h: flight.h, vx: flight.vx, vh: flight.vh });
    up.t = flight.t;
    up.x = flight.x;
    return up;
  }
  #canClimb(): boolean {
    return inOrbit(climb(this.#upper()));
  }
  #climb(): this {
    this.back = true;
    const up = climb(this.#upper());
    const path = [...this.flight.path, ...up.path];
    this.flight = Object.assign(up, { path });
    this.part('climb');
    this.#finish('aborted', 0, false);
    return this;
  }

  #stand(): void {
    const { flight, craft, plan } = this;
    const last = flight.path.at(-1);
    const [fall, side] = [Math.abs(last?.vh ?? 0), Math.abs(last?.vx ?? 0)];
    const miss = this.miss();
    const spot = plan.spots[miss > NEAR ? 'tube' : (this.site ?? 'plain')][this.spot];
    const { slope = 0, stone = 0 } = spot ?? {};
    const stand = standAfter(craft.feet, { slope: slope * DEGREE, stone, side, fall });
    const tilt = stand.over ? 90 : stand.tilt / DEGREE;
    const story: MoonStory =
      fall > craft.breaks || Math.hypot(fall, side) > craft.breaks + 2
        ? flight.dry
          ? 'empty'
          : 'crashed'
        : stand.over
          ? 'lies'
          : fall > craft.takes
            ? 'hard'
            : tilt > LEANS
              ? 'tilted'
              : miss > NEAR
                ? 'far'
                : 'soft';
    this.#finish(story, tilt, stand.over);
  }

  /** km past the place that the plan was made for. */
  miss(): number {
    const how = this.choices[1] ?? 'book';
    return Math.max(0, this.flight.x - planned(this.plan.craft, how)) / 1000;
  }

  #finish(story: MoonStory, tilt: number, tipped: boolean): void {
    const { flight, craft, site } = this;
    const last = flight.path.at(-1);
    const [fall, side] = this.back ? [0, 0] : [Math.abs(last?.vh ?? 0), Math.abs(last?.vx ?? 0)];
    const outcome = story === 'soft' ? 'success' : BAD.has(story) ? 'lost' : 'partial';
    const there = !this.back && outcome !== 'lost' && this.miss() <= NEAR ? site : null;
    const worth = there ? SITES[there].worth : 0;
    const stands = !tipped && tilt < 25 && fall < craft.breaks && !BAD.has(story);
    this.end = {
      outcome,
      story,
      choices: this.choices.slice(0, this.asked),
      site: there,
      // From where it leans or lies, only its cameras can look around.
      worth: outcome === 'success' ? worth : Math.min(1, worth),
      fall,
      side,
      tilt,
      left: flight.hover,
      miss: this.back ? 0 : this.miss(),
      returns: this.back || (craft.upper !== null && stands && upperReaches()),
    };
  }
}
const BAD: ReadonlySet<MoonStory> = new Set(['crashed', 'empty']);

/** m along the ground from the start of the engine to the first hover, as it was planned. */
const known = new Map<string, number>();
function planned(craft: MoonCraftKey, how: MoonChoice): number {
  const key = `${craft} ${how}`;
  let x = known.get(key);
  if (x === undefined) {
    const most = BRAKES[how as MoonBrake] ?? BRAKES.book;
    x = over(new Descent(MOON_CRAFTS[craft].lander).steer(GATE, most)).x;
    known.set(key, x);
  }
  return x;
}

/** The upper half of the crew's lander, from the ground into its orbit. */
export function flyUp(): Descent {
  const { upper, lander } = MOON_CRAFTS.crew;
  return climb(new Descent(upper ?? lander, { h: 0.01, vx: 0 }));
}
let reaches: boolean | null = null;
const upperReaches = (): boolean => (reaches ??= inOrbit(flyUp()));

/** The landing as far as the player has decided. */
export function flyMoon(plan: MoonPlan, choices: readonly MoonChoice[]): MoonFlight {
  const run = new Run(plan, choices).play();
  const { flight, parts, next, end, site, spot } = run;
  return {
    plan,
    site,
    path: flight.path,
    parts,
    next,
    end,
    spot,
    far: !run.back && run.miss() > NEAR,
  };
}
/** The next call the player has to make, or null when there is none any more. */
export const moonChoices = (plan: MoonPlan, soFar: readonly MoonChoice[] = []) =>
  flyMoon(plan, soFar).next;

/** What comes of it. A call without an answer goes the way that the crew would take. */
export function endMoon(plan: MoonPlan, choices: readonly MoonChoice[]): MoonEnd {
  const said = [...choices];
  for (;;) {
    const { next, end } = flyMoon(plan, said);
    if (end) return end;
    said.push(next?.crew ?? '');
  }
}

const shrinks = (push: number, isp: number) => 1 / massAfter(1, push, isp);

/** kg in the orbit round the Earth that such a landing needs, with the stage that pushes it. */
export function moonWeight(craft: MoonCraftKey): { readonly lander: number; readonly all: number } {
  const { lander, tug } = MOON_CRAFTS[craft];
  const { leaving, arriving } = moonWay();
  const low = lander.dry + lander.propellant;
  // Either the stage brakes at the Moon and then drops off, or the lander does it alone.
  if (tug.brakes)
    return { lander: low, all: (low + tug.dry) * shrinks(leaving + arriving, tug.isp) };
  const arrives = low * shrinks(arriving, lander.isp);
  return { lander: arrives, all: (arrives + tug.dry) * shrinks(leaving, tug.isp) };
}

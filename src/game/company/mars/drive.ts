import type { Dice } from '../rocket/faults.ts';
import type { MarsSite } from '../rocket/mars.ts';
import { ROVER, ROVER_TOOLS, type RoverDesign, type RoverTool } from './rover.ts';

/**
 * The drive over Mars: one order a day, and the picture the next morning. It leads along the old
 * river in five stops to a stone. All that is hidden lies in the dice of the plan, so the same
 * orders always tell the same story. The rover is never lost: bad luck and bad orders cost days,
 * and when the winter comes there is no time left for detours.
 */
export interface DriveWay {
  /**
   * `short`, `round` or `look`, or an answer to trouble or to the stone. `sleep` at a way: the mast
   * has seen a storm come, so it waits for its end and drives round then.
   */
  readonly key: string;
  /** m, days it takes, and what it asks of battery and wheels, 0 to 1, as far as anybody knows. */
  readonly metres: number;
  readonly days: number;
  readonly battery: number;
  readonly wear: number;
  /**
   * How likely it goes as planned, 0 to 1, from what the sign says. On a way that also means that no
   * storm comes. The weather mast knows that, and everybody else can only guess.
   */
  readonly chance: number;
  /** Days if it does not go as planned. Only where it is known. */
  readonly worst?: number;
  /** Of `days`: so many it stands and fills its battery first. */
  readonly loads?: number;
  /** What a detour may find, which tool sees it, whether it is on board, and how likely it is found. */
  readonly looks?: {
    readonly find: DriveFind;
    readonly tool: RoverTool;
    readonly has: boolean;
    readonly chance: number;
  };
}
export interface DrivePlan {
  readonly dice: readonly number[];
  readonly site: MarsSite;
  readonly design: RoverDesign;
  /** 0 to 1: how well the driver knows it. */
  readonly skill: number;
  /** 0 to 1: how whole it came down, and whether an orbiter passes on its pictures. */
  readonly health: number;
  readonly orbiter: boolean;
}
export type DriveFind =
  'pebbles' | 'layers' | 'clay' | 'salt' | 'ripples' | 'water-stone' | 'devil' | 'shield';
export type DriveAsk = 'way' | 'sand' | 'storm' | 'wheel' | 'drill';
export type DriveSign =
  /** At `way`: sharp stones on the short way, deep sand on the way round, or nothing bad. */
  | 'stones'
  | 'sand'
  | 'calm'
  /** `sand`: how deep the wheels are in. */
  | 'shallow'
  | 'deep'
  /** `storm` */
  | 'thin'
  | 'thick'
  /** `wheel`: a stone is caught in it, or its motor is silent. */
  | 'stone'
  | 'motor'
  /** `drill`: how the stone at the end looks. */
  | 'soft'
  | 'hard';
export interface DriveQuestion {
  /** 0 to 4: the stop it stands at. */
  readonly stop: number;
  readonly ask: DriveAsk;
  readonly ways: readonly DriveWay[];
  readonly sign: DriveSign;
  /** What happens if nobody says anything. */
  readonly crew: string;
  /** Days until the winter. From 0 on nothing but the way itself is on offer. */
  readonly winter: number;
  /** Whether dust comes on the next piece. Only the weather mast on the rover knows, else null. */
  readonly dust: boolean | null;
}
/** What came of one order: a piece of the way for the film and the picture. */
export interface DriveLeg {
  /** The stop it left from. */
  readonly stop: number;
  readonly ask: DriveAsk;
  readonly key: string;
  /** m along and across the old river, from where to where. The film drives this line. */
  readonly line: readonly (readonly [x: number, z: number])[];
  /** m on this order. The first one also counts the way from the plain or the dunes to the river. */
  readonly metres: number;
  readonly days: number;
  readonly found: readonly DriveFind[];
  /** What stops it at the end of this piece. */
  readonly trouble: 'sand' | 'storm' | 'wheel' | null;
  /** Whether the order went as planned. */
  readonly well: boolean;
  /** After it, 0 to 1. */
  readonly battery: number;
  readonly wheels: number;
}
export interface DriveEnd {
  /** `river-late`: the winter was there first. */
  readonly story: 'river' | 'river-late';
  readonly metres: number;
  readonly days: number;
  readonly finds: readonly DriveFind[];
  /** How much the stone told: that there was water, for how long, and that something could have lived in it. */
  readonly learned: 1 | 2 | 3;
}
export interface DriveState {
  readonly plan: DrivePlan;
  readonly legs: readonly DriveLeg[];
  readonly next: DriveQuestion | null;
  readonly end: DriveEnd | null;
  /** How it stands there now. */
  readonly days: number;
  readonly battery: number;
  readonly wheels: number;
  /** One wheel only drags along. */
  readonly lame: boolean;
  readonly at: readonly [x: number, z: number];
}

/** Days after which it is too cold for detours. */
export const WINTER = 24;
const DICE = 72;
/** m and days from the landing place to the river. All three places lie in one crater. */
const BEFORE: Readonly<Record<MarsSite, readonly [metres: number, days: number]>> = {
  river: [0, 0],
  dunes: [900, 2],
  plain: [1400, 3],
};

/**
 * The stops, in the coordinates of `render/mars/heights.ts`. The river comes along z = 62 + 34
 * sin(x / 190), and goes round the table hill that stands from x = 330 on.
 */
export const STOPS: readonly (readonly [x: number, z: number])[] = [
  [0, 8],
  [105, 80],
  [212, 93],
  [322, 97],
  [430, 142],
];
/** m to the side that each way swings out, for each piece. The last one keeps away from the hill. */
const SWINGS: Readonly<Record<string, readonly number[]>> = {
  short: [0, 4, -3, 5],
  round: [-24, 34, 33, 30],
  look: [24, -36, -36, 44],
};
/** The share of a piece after which trouble comes. */
const HALFWAY = 0.5;

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
/** Saves stay short, and the numbers on the screen are the ones that count. */
const neat = (value: number, steps = 1000) => Math.round(value * steps) / steps;

/** The way of one piece, from one stop to the next, or a part of it. */
function lineOf(stop: number, key: string, from = 0, to = 1) {
  const [a, b] = [STOPS[stop] ?? [0, 0], STOPS[stop + 1] ?? [0, 0]];
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const long = Math.hypot(dx, dz);
  const out = SWINGS[key]?.[stop] ?? 0;
  const steps = Math.max(4, Math.round(14 * (to - from)));
  return Array.from({ length: steps + 1 }, (_, i): readonly [number, number] => {
    const s = from + ((to - from) * i) / steps;
    // It leaves and arrives along the river, so that no stop has a sharp corner.
    const side = out * Math.sin(Math.PI * s) ** 1.5;
    return [
      neat(a[0] + dx * s - (dz / long) * side, 100),
      neat(a[1] + dz * s + (dx / long) * side, 100),
    ];
  });
}
const longOf = (line: DriveLeg['line']) =>
  line.reduce((all, [x, z], i) => {
    const before = line[i - 1];
    return before ? all + Math.hypot(x - before[0], z - before[1]) : 0;
  }, 0);

/** Everything that is hidden, in one go. Always the same number of dice. */
export const planDrive = (
  dice: Dice,
  about: {
    readonly site: MarsSite;
    readonly design: RoverDesign;
    readonly skill: number;
    readonly health: number;
    readonly orbiter: boolean;
  },
): DrivePlan => ({
  dice: Array.from({ length: DICE }, () => neat(dice(), 1e4)),
  site: about.site,
  design: {
    name: about.design.name,
    size: about.design.size,
    wheels: about.design.wheels,
    power: about.design.power,
    tools: [...about.design.tools],
  },
  skill: clamp(about.skill),
  health: clamp(about.health),
  orbiter: about.orbiter,
});

/** How often it is only a stone in the wheel, and how often the stone at the end is a soft one. */
const STONE = 0.55;
const SOFT = 0.6;
/** How often there is a storm at all, on one of the three pieces after the first. */
const STORMY = 0.8;
/** Days that a storm lasts. */
const sleeps = (thick: boolean) => (thick ? 5 : 3);
/** How likely something is, if a sign that is right so often says so, or says the opposite. */
const likely = (often: number, honest: number, says: boolean) => {
  const [yes, no] = says
    ? [often * honest, (1 - often) * (1 - honest)]
    : [often * (1 - honest), (1 - often) * honest];
  return yes / (yes + no);
};

const GROUNDS = ['stones', 'sand', 'calm'] as const;
type Ground = (typeof GROUNDS)[number];

/** Drives until the orders run out. */
class Trip {
  readonly plan: DrivePlan;
  readonly choices: readonly string[];
  readonly legs: DriveLeg[] = [];
  readonly finds: DriveFind[] = [];
  readonly #parts;
  /** Where the dust storm waits, 1 to 3, or -1. The first piece is always calm. */
  readonly #storm: number;
  /** What each detour may find. */
  readonly #sights: readonly RoverTool[];
  asked = 0;
  days = 0;
  metres = 0;
  battery = 0.8;
  wheels: number;
  lame = false;
  dusty = false;
  at: readonly [number, number] = [0, 0];
  next: DriveQuestion | null = null;
  end: DriveEnd | null = null;

  constructor(plan: DrivePlan, choices: readonly string[]) {
    this.plan = plan;
    this.choices = choices;
    const { size, wheels, power, tools } = plan.design;
    this.#parts = {
      size: ROVER.size[size],
      wheels: ROVER.wheels[wheels],
      power: ROVER.power[power],
    };
    this.wheels = neat(0.6 + 0.4 * plan.health);
    this.at = STOPS[0] ?? this.at;
    this.#storm = this.#die(0) < STORMY ? 1 + Math.floor(this.#die(1) * 3) : -1;
    const order = ROVER_TOOLS.map((tool, i) => ({ tool, at: this.#die(2 + i) }))
      .toSorted((a, b) => a.at - b.at)
      .map(({ tool }) => tool);
    // There are four detours and five sights. What the rover can see is never the missing one.
    const misses = order.findLast((tool) => !tools.includes(tool));
    this.#sights = order.filter((tool) => tool !== misses);
  }

  #die(i: number): number {
    return this.plan.dice[i] ?? 0.5;
  }
  /** Ten dice of their own for each piece, so that no order changes what waits further on. */
  #at(stop: number, i: number): number {
    return this.#die(10 + stop * 12 + i);
  }
  has(tool: RoverTool): boolean {
    return this.plan.design.tools.includes(tool);
  }

  #charge(): number {
    const { power } = this.#parts;
    return this.dusty ? power.dusty : power.gives;
  }
  /** Lets days pass and pays for them. Returns what a leg has to note. */
  #pass(days: number, battery: number, wear: number): void {
    this.days += days;
    this.battery = neat(clamp(this.battery - battery + days * this.#charge(), 0.02));
    this.wheels = neat(clamp(this.wheels - wear, 0.1));
  }
  #note(leg: Pick<DriveLeg, 'stop' | 'ask' | 'key' | 'line' | 'days'> & Partial<DriveLeg>): void {
    const metres = leg.metres ?? Math.round(longOf(leg.line));
    this.metres += metres;
    const found = [...new Set(leg.found)].filter((find) => !this.finds.includes(find));
    this.finds.push(...found);
    this.at = leg.line.at(-1) ?? this.at;
    this.legs.push({
      trouble: null,
      well: true,
      ...leg,
      metres,
      found,
      battery: this.battery,
      wheels: this.wheels,
    });
  }

  /** The order for a question, or null when there is none yet. */
  #ask(
    stop: number,
    ask: DriveAsk,
    sign: DriveSign,
    crew: string,
    ways: readonly DriveWay[],
  ): string | null {
    const said = this.choices[this.asked];
    this.asked += 1;
    if (said !== undefined) return ways.some(({ key }) => key === said) ? said : crew;
    const dust = ask === 'way' && this.has('air') ? this.#storm === stop : null;
    this.next = { stop, ask, ways, sign, crew, winter: Math.max(0, WINTER - this.days), dust };
    return null;
  }

  play(): this {
    for (let stop = 0; stop < 4; stop++) if (!this.#piece(stop)) return this;
    this.#stone();
    return this;
  }

  /** How likely stones break a wheel, and how likely sand holds it. */
  #breaks(ground: Ground): number {
    const tough = this.plan.design.wheels === 'hard' ? 0.5 : 1;
    const worn = 0.3 * (1 - this.wheels);
    return clamp(((ground === 'stones' ? 0.6 : 0.08) + worn) * tough * (this.lame ? 0.5 : 1));
  }
  #sinks(ground: Ground): number {
    const { size, wheels, power } = this.#parts;
    const deep = ground === 'sand' ? 0.62 : 0.1;
    return clamp(
      (deep + power.sinks) * size.sinks * wheels.sinks * (1 - 0.35 * this.plan.skill),
      0,
      0.95,
    );
  }
  /** Trouble on a way over a kind of ground. */
  #risk(key: string, ground: Ground): number {
    if (key === 'short') return this.#breaks(ground);
    return key === 'round' ? this.#sinks(ground) : 0.5 * this.#sinks('calm') + 0.05;
  }
  #wears(key: string, ground: Ground): number {
    const rate = this.#parts.wheels.wear;
    return key === 'short'
      ? rate * (ground === 'stones' ? 1.7 : 0.8)
      : rate * (key === 'round' ? 0.25 : 0.5);
  }

  /** How likely a storm comes on this piece, as far as anybody on Earth can know. */
  #storms(stop: number): number {
    if (this.has('air')) return this.#storm === stop ? 1 : 0;
    // The first piece is always calm, and there is never a second storm.
    if (stop === 0 || (this.#storm > 0 && this.#storm < stop)) return 0;
    const each = STORMY / 3;
    return each / (1 - each * (stop - 1));
  }
  /** From one stop to the next, with at most one trouble on the way. */
  #piece(stop: number): boolean {
    const { plan } = this;
    const ground = GROUNDS[Math.min(2, Math.floor(this.#at(stop, 0) * 3))] ?? 'calm';
    // Pictures from above, and a radar that looks into the ground, know it better.
    const honest = 0.72 + (plan.orbiter ? 0.16 : 0) + (this.has('radar') ? 0.08 : 0);
    const others = GROUNDS.filter((one) => one !== ground);
    const sign =
      this.#at(stop, 1) < honest
        ? ground
        : (others[Math.floor(this.#at(stop, 2) * others.length)] ?? ground);
    const guess = (value: (one: Ground) => number) =>
      GROUNDS.reduce(
        (all, one) => all + value(one) * (one === sign ? honest : (1 - honest) / 2),
        0,
      );
    const [before, far] = stop === 0 ? BEFORE[plan.site] : [0, 0];
    const tool = this.#sights[stop] ?? 'camera';
    const find = ROVER.tools[tool].finds;
    const has = this.has(tool);
    const sees = has ? 0.92 : 0.3;
    const { pace } = this.#parts.size;
    const hurries = this.days >= WINTER;

    const calm = 1 - this.#storms(stop);
    const ways = (hurries ? ['short', 'round'] : ['short', 'round', 'look']).map(
      (key): DriveWay => {
        const battery = { short: 0.24, round: 0.32, look: 0.4 }[key] ?? 0;
        const lacks = battery + 0.05 - this.battery;
        const loads = lacks > 0 ? Math.ceil(lacks / this.#charge() - 1e-9) : 0;
        // Without an orbiter each picture waits a day until the Earth stands right.
        const days =
          pace + { short: 0, round: 1, look: 2 }[key as 'short'] + far + (plan.orbiter ? 0 : 1);
        return {
          key,
          metres: before + Math.round(longOf(lineOf(stop, key))),
          days: days + loads + (this.lame ? 1 : 0),
          battery,
          wear: neat(
            guess((one) => this.#wears(key, one)),
            100,
          ),
          chance: neat(calm * (1 - guess((one) => this.#risk(key, one))), 100),
          ...(loads > 0 && { loads }),
          ...(key === 'look' && { looks: { find, tool, has, chance: sees } }),
        };
      },
    );
    // Whoever sees the storm come stands with its back to the wind in time.
    const waits = this.has('air') && this.#storm === stop ? this.#waits(stop, ways[1]) : null;
    // It is the way round, only later. Nobody would drive that one into the storm.
    if (waits) ways.splice(0, Infinity, ...ways.filter((one) => one.key !== 'round'), waits.way);
    const key = this.#ask(stop, 'way', sign, waits ? 'sleep' : 'round', ways);
    if (waits && key === 'sleep') return this.#shelter(stop, waits);
    const way = ways.find((one) => one.key === key);
    if (!key || !way) return false;

    const storm = this.#storm === stop;
    const breaks = this.#at(stop, 3) < this.#risk(key, ground);
    const trouble = storm ? 'storm' : !breaks ? null : key === 'short' ? 'wheel' : 'sand';
    const found: DriveFind[] = [];
    // What lies on the way itself: round stones in the bed, and small waves on the sand.
    if (key === 'short' && this.#at(stop, 4) < 0.6) found.push('pebbles');
    if (key === 'round' && this.#at(stop, 4) < 0.6) found.push('ripples');
    if (key === 'look' && this.#at(stop, 5) < sees) found.push(find);
    this.#pass(way.days, way.battery, this.#wears(key, ground));
    const line = lineOf(stop, key, 0, trouble ? HALFWAY : 1);
    this.#note({
      stop,
      ask: 'way',
      key,
      line,
      metres: before + Math.round(longOf(line)),
      days: way.days,
      trouble,
      found: trouble ? [] : found,
      well: !trouble,
    });
    if (!trouble) return true;
    const rest = lineOf(stop, key, HALFWAY, 1);
    if (trouble === 'sand') return this.#sand(stop, rest, found);
    return trouble === 'storm' ? this.#dust(stop, rest, found) : this.#wheel(stop, rest, found);
  }

  /** The way round, after so many days of sleep before it. The mast knows how thick it is, mostly. */
  #waits(
    stop: number,
    round: DriveWay | undefined,
  ): {
    way: DriveWay;
    least: number;
    asleep: number;
  } {
    const thick = this.#at(stop, 6) < 0.5;
    const looksThick = thick === this.#at(stop, 7) < 0.97;
    // It has not driven half of the way first, and looks for the best line while it stands.
    const least = sleeps(looksThick) - 1;
    const most = sleeps(true) - 1;
    const { metres = 0, days = 1, battery = 0, wear = 0 } = round ?? {};
    return {
      way: {
        key: 'sleep',
        metres,
        days: days + least,
        battery,
        wear,
        chance: 1,
        ...(most > least && { worst: days + most }),
        ...(round?.loads !== undefined && { loads: round.loads }),
      },
      least,
      asleep: sleeps(thick) - 1,
    };
  }
  /** Sleeps where it stands until the storm is over, and drives round then. Nothing goes wrong. */
  #shelter(
    stop: number,
    { way, least, asleep }: { way: DriveWay; least: number; asleep: number },
  ): boolean {
    const drives = way.days - least;
    const days = drives + asleep;
    // What little comes through the dust is what the heating takes.
    this.#pass(drives, way.battery, way.wear);
    this.days += asleep;
    const found: DriveFind[] = this.#at(stop, 8) < 0.7 ? ['devil'] : [];
    if (this.#at(stop, 4) < 0.6) found.push('ripples');
    const line = lineOf(stop, 'round');
    this.#note({ stop, ask: 'storm', key: 'sleep', line, metres: way.metres, days, found });
    return true;
  }

  /** Slowly back and forth, which always works, or with full power. */
  #sand(stop: number, line: DriveLeg['line'], found: DriveFind[]): boolean {
    const { skill } = this.plan;
    const deep = this.#at(stop, 6) < 0.5;
    const honest = 0.8 + 0.15 * skill;
    const works = (one: boolean) => (one ? 0.15 : 0.85) + 0.1 * skill;
    const looksDeep = deep === this.#at(stop, 7) < honest;
    const chance = honest * works(looksDeep) + (1 - honest) * works(!looksDeep);
    const metres = Math.round(longOf(line));
    const key = this.#ask(stop, 'sand', looksDeep ? 'deep' : 'shallow', 'slow', [
      { key: 'slow', metres, days: 3, battery: 0.15, wear: 0.02, chance: 1 },
      {
        key: 'push',
        metres,
        days: 1,
        battery: 0.25,
        wear: 0.03,
        chance: neat(chance, 100),
        worst: 6,
      },
    ]);
    if (!key) return false;
    const well = key === 'slow' || this.#at(stop, 8) < works(deep);
    const days = key === 'slow' ? 3 : well ? 1 : 6;
    this.#pass(days, key === 'slow' ? 0.15 : 0.25, key === 'slow' ? 0.02 : well ? 0.03 : 0.1);
    this.#note({ stop, ask: 'sand', key, line, days, found, well });
    return true;
  }

  /** Sleep until it is over, or drive on blind. Only the Sun needs a clear sky. */
  #dust(stop: number, line: DriveLeg['line'], found: DriveFind[]): boolean {
    const sun = this.plan.design.power === 'sun';
    const thick = this.#at(stop, 6) < 0.5;
    const honest = this.has('air') ? 0.97 : 0.8;
    const looksThick = thick === this.#at(stop, 7) < honest;
    // Whoever drives through a thick one sees nothing, and with the Sun as the only power stands still.
    const chance = looksThick ? 1 - honest : honest;
    const stands = sun ? 7 : 2;
    const metres = Math.round(longOf(line));
    this.dusty = true;
    const key = this.#ask(stop, 'storm', looksThick ? 'thick' : 'thin', 'sleep', [
      {
        key: 'sleep',
        metres,
        days: sleeps(looksThick),
        battery: 0.1,
        wear: 0,
        chance: 1,
        worst: sleeps(true),
      },
      {
        key: 'drive',
        metres,
        days: 1,
        battery: sun ? 0.3 : 0.15,
        wear: 0.08,
        chance: neat(chance, 100),
        worst: stands,
      },
    ]);
    if (!key) return false;
    const well = key === 'sleep' || !thick;
    const days = key === 'sleep' ? sleeps(thick) : thick ? stands : 1;
    // Asleep it needs little, but the warmth for the night comes out of the battery.
    if (key === 'sleep') this.#pass(days, sun ? days * this.#charge() + 0.12 : 0.1, 0);
    else this.#pass(days, thick && sun ? 0.8 : sun ? 0.3 : 0.15, well ? 0.08 : 0.16);
    const seen: DriveFind[] = well ? [...found] : [];
    // After the storm a small whirlwind sometimes cleans the panels.
    if (this.#at(stop, 8) < (this.has('air') ? 0.7 : 0.35)) {
      this.dusty = false;
      if (key === 'sleep') seen.push('devil');
    }
    this.#note({ stop, ask: 'storm', key, line, days, found: seen, well });
    return true;
  }

  /** Shake the stone out of it, or let the wheel drag, which scratches up what lies below. */
  #wheel(stop: number, line: DriveLeg['line'], found: DriveFind[]): boolean {
    const stone = this.#at(stop, 6) < STONE;
    const honest = 0.82 + 0.13 * this.plan.skill;
    const looksStone = stone === this.#at(stop, 7) < honest;
    const metres = Math.round(longOf(line));
    const key = this.#ask(stop, 'wheel', looksStone ? 'stone' : 'motor', 'shake', [
      {
        key: 'shake',
        metres,
        days: 2,
        battery: 0.15,
        wear: 0.02,
        chance: neat(likely(STONE, honest, looksStone), 100),
        worst: 5,
      },
      { key: 'drag', metres, days: 1, battery: 0.2, wear: 0.1, chance: 1 },
    ]);
    if (!key) return false;
    const shakes = key === 'shake';
    const well = !shakes || stone;
    const days = shakes ? (stone ? 2 : 5) : 1;
    // A wheel that drags along costs a day on every piece that follows.
    if (!shakes || !stone) this.lame = true;
    this.#pass(days, shakes ? 0.15 : 0.2, shakes ? 0.02 : 0.1);
    const white = !shakes && this.#at(stop, 8) < 0.6;
    this.#note({
      stop,
      ask: 'wheel',
      key,
      line,
      days,
      found: white ? [...found, 'salt'] : found,
      well,
    });
    return true;
  }

  /** The stone at the end. It is always found, but how much it tells depends on tool and order. */
  #stone(): void {
    const stop = 4;
    const { plan } = this;
    const soft = this.#at(stop, 0) < SOFT;
    const honest = 0.8 + 0.12 * plan.skill;
    const looksSoft = soft === this.#at(stop, 1) < honest;
    const chance = neat(likely(SOFT, honest, looksSoft), 100);
    const reads = Math.max(0.1, ...plan.design.tools.map((tool) => ROVER.tools[tool].reads));
    const flat = { metres: 3, wear: 0 };
    const drill = this.has('drill');
    const key = this.#ask(
      stop,
      'drill',
      looksSoft ? 'soft' : 'hard',
      drill ? 'scratch' : 'stare',
      drill
        ? [
            { key: 'deep', ...flat, days: 2, battery: 0.3, chance, worst: 6 },
            { key: 'scratch', ...flat, days: 1, battery: 0.1, chance: 1 },
          ]
        : [
            {
              key: 'wheel',
              ...flat,
              days: 1,
              battery: 0.15,
              wear: 0.1,
              chance,
            },
            { key: 'stare', ...flat, days: 3, battery: 0.1, chance: reads },
          ],
    );
    if (!key) return;
    const well = key === 'scratch' || (key === 'stare' ? this.#at(stop, 2) < reads : soft);
    const learned = key === 'deep' && well ? 3 : key === 'scratch' || well ? 2 : 1;
    const days = { deep: well ? 2 : 6, scratch: 1, wheel: 1, stare: 3 }[key as 'deep'];
    const [x, z] = STOPS[stop] ?? [0, 0];
    this.#pass(
      days,
      { deep: 0.3, scratch: 0.1, wheel: 0.15, stare: 0.1 }[key as 'deep'],
      key === 'wheel' ? 0.1 : 0,
    );
    this.#note({
      stop,
      ask: 'drill',
      key,
      // The last metres, up to the stone.
      line: [
        [x, z],
        [x + 3, z],
      ],
      days,
      found: ['water-stone'],
      well,
    });
    const { metres, days: all, finds } = this;
    this.end = {
      story: all > WINTER ? 'river-late' : 'river',
      metres,
      days: all,
      finds: [...finds],
      learned,
    };
  }
}

/** The drive as far as there are orders. */
export function driveOn(plan: DrivePlan, choices: readonly string[]): DriveState {
  const trip = new Trip(plan, choices).play();
  const { legs, next, end, days, battery, wheels, lame, at } = trip;
  return { plan, legs, next, end, days, battery, wheels, lame, at };
}

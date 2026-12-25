import {
  type Latch,
  STILL,
  Track,
  chanceToHold,
  fuelFor,
  isGlare,
  isNight,
  liftCost,
  liftedBy,
  offsetFrom,
  orbitRate,
  otherEnd,
  speedFrom,
  strain,
  sunAhead,
  wrap,
} from '../../../sim/meeting.ts';
import type { Dice } from './faults.ts';

/**
 * Two craft meet in orbit. The player leads the flight and never steers: a few calls, each with
 * what it takes, and everything between them is calculated. The same plan and the same calls always
 * give the same meeting. Whatever dice are needed lie in the plan.
 */
export type MeetKind = 'rescue' | 'junk' | 'telescope' | 'station' | 'dock';
/** What the player says at a call. Plain text, so that it can lie in a save. */
export type MeetChoice = string;
export type Surprise = 'sun' | 'stuck' | 'spins' | 'breaks' | 'silence' | 'wing' | 'cover';
export type Junk = 'stage' | 'weather' | 'paint' | 'glove';
export type Tool = 'clamp' | 'arm' | 'net' | 'port';

/** What made a contact harder than it had to be: something that was said, or the light. */
export type Why =
  'quick' | 'side' | 'spins' | 'hit' | 'alone' | 'sun' | 'dark' | 'turned' | 'tilted';

export interface MeetPlan {
  readonly kind: MeetKind;
  /** Which of several flights for the same thing, from 1. Only the telescope has more than one. */
  readonly leg: number;
  readonly surprise: Surprise;
  readonly junk: Junk | null;
  /** The side that has to come round: how far it is past us if the crew goes in at once, degrees. */
  readonly facing: number;
  /** degrees in a second */
  readonly spin: number;
  /** 0 for a crew that has never done this, up to 3. */
  readonly skill: number;
  /** Between 0 and 1, one after the other for everything that nobody can know. */
  readonly luck: readonly number[];
}

export interface MeetEnd {
  readonly outcome: 'success' | 'partial' | 'lost';
  /** What decided it, a key of the texts. */
  readonly cause: 'held' | 'crooked' | 'missed' | 'opened' | 'half-open' | 'given-up';
  /** Contacts, or tries to loosen something. */
  readonly tries: number;
  /** What is left, 0 to 1. */
  readonly gas: number;
  readonly battery: number;
  readonly minutes: number;
  /** The height that the push brought: how high it was lifted, or how low it dips now. km */
  readonly height: number | null;
  /** What made the last contact hard, for one that never held. Meetings of old games lack it. */
  readonly why?: readonly Why[];
}

export type CallKey = 'pace' | Surprise | 'grab' | 'again' | 'push' | 'loosen';
export interface MeetOption {
  readonly key: MeetChoice;
  /** The chance that it works, where one is known. */
  readonly chance: number | null;
  /** How exactly the craft would arrive after it, 0 to 1. Null where nothing has to be hit. */
  readonly aim: number | null;
  /** What is left after it, 0 to 1. */
  readonly gas: number;
  readonly battery: number;
  readonly minutes: number;
  /** False when the gas or the battery would not last. */
  readonly possible: boolean;
}
export interface MeetCall {
  readonly key: CallKey;
  readonly options: readonly MeetOption[];
  /** How exactly it would arrive as things are, 0 to 1. */
  readonly aim: number | null;
  /** What makes it hard now, or what made the last contact hard. */
  readonly why: readonly Why[];
  /** What the crew does by itself if nobody says anything. */
  readonly crew: MeetChoice;
}

/** A piece of the meeting, for the film and the gauges. Times in s of the flight. */
export interface Section {
  readonly key: string;
  readonly from: number;
  readonly to: number;
  /** At its end, 0 to 1. */
  readonly gas: number;
  readonly battery: number;
}
/** From `at` on it turns at `rate` degrees in a second, beginning with `angle`. */
export interface Turning {
  readonly at: number;
  readonly angle: number;
  readonly rate: number;
}

export interface MeetFlight {
  readonly plan: MeetPlan;
  readonly altitude: number;
  readonly track: Track;
  readonly sections: readonly Section[];
  readonly turns: readonly Turning[];
  /** The Sun at the start: degrees over the way ahead. */
  readonly sun: number;
  readonly tool: Tool;
  readonly next: MeetCall | null;
  readonly end: MeetEnd | null;
  /** How far beside the middle it touched, in shares of what the latches take. */
  readonly offset: number;
}

interface Rules {
  /** km */
  readonly altitude: number;
  /** kg: the craft that comes, its cold gas, and the propellant of its main engine. */
  readonly mass: number;
  readonly gas: number;
  readonly fuel: number;
  /** Minutes that the battery lasts. */
  readonly battery: number;
  /** m, for a crew without experience. */
  readonly spread: number;
}

const GAS_ISP = 65;
const ENGINE_ISP = 225;
const PORT: Latch = { offset: 0.1, angle: 5, speed: 0.3 };
const LATCHES: Readonly<Record<Tool, Latch>> = {
  clamp: { offset: 0.12, angle: 16, speed: 0.3 },
  arm: { offset: 0.3, angle: 40, speed: 0.3 },
  net: { offset: 1, angle: 75, speed: 3 },
  port: PORT,
};
/** The spread of a good first try, in shares of the offset that the tool takes. */
const SPREAD: Readonly<Record<Tool, number>> = { clamp: 0.42, arm: 0.48, net: 0.48, port: 0.48 };

const RULES: Readonly<Record<MeetKind, Omit<Rules, 'spread'>>> = {
  rescue: { altitude: 550, mass: 400, gas: 2.9, fuel: 60, battery: 31 },
  junk: { altitude: 620, mass: 350, gas: 2.5, fuel: 78, battery: 31 },
  telescope: { altitude: 600, mass: 450, gas: 3.1, fuel: 0, battery: 31 },
  station: { altitude: 400, mass: 3000, gas: 11, fuel: 0, battery: 26 },
  dock: { altitude: 400, mass: 400, gas: 2.9, fuel: 0, battery: 31 },
};
export const JUNK: Readonly<Record<Junk, { mass: number; tool: Tool; spin: number }>> = {
  stage: { mass: 600, tool: 'arm', spin: 2.4 },
  weather: { mass: 130, tool: 'net', spin: 3.2 },
  paint: { mass: 14, tool: 'net', spin: 5 },
  glove: { mass: 1, tool: 'net', spin: 4 },
};
/** The satellite that is pushed up, and the height where it is safe. */
const LOST_SATELLITE = { mass: 320, goal: 750 } as const;
/** Whatever dips lower than this is gone within a day, km. */
export const BURNS_AT = 80;
/** How much of the propellant is left for the push if the craft hangs on crooked. */
const CROOKED = 0.35;

const PACES: Readonly<Record<string, { far: number; near: number; spread: number }>> = {
  quick: { far: 0.85, near: 0.4, spread: 1.15 },
  steady: { far: 0.45, near: 0.25, spread: 1 },
  slow: { far: 0.24, near: 0.18, spread: 0.9 },
};
/** m between the two at the start, and where the crew stops and looks. */
const FAR = 240;
export const HOLD = 5;
/** A call decides what happens this many seconds later. The film slows down until then. */
export const THINK = 3;
/** Half of it hangs on: a contact that is a little too much for the latches. */
const HALF = 1.2;
/** m/s at which two ports touch. */
export const TOUCH = 0.12;
const GLARE = 1.5;
const DARK = 1.2;

const SURPRISES: Readonly<Record<MeetKind, readonly Surprise[]>> = {
  rescue: ['sun', 'stuck', 'spins'],
  junk: ['breaks', 'spins', 'sun'],
  telescope: ['stuck', 'sun'],
  station: ['wing'],
  dock: ['silence'],
};
const JUNKS: readonly Junk[] = ['stage', 'paint', 'weather', 'glove'];
/** Where the Sun stands at the start, degrees over the way ahead. */
const SUN_AT: Readonly<Record<MeetKind, number>> = {
  rescue: 95,
  junk: 88,
  telescope: 62,
  station: 40,
  dock: 146,
};
/** It rises straight ahead while the craft comes closer. */
const SUNRISE = -35;

const pick = <T>(list: readonly T[], value: number) =>
  list[Math.min(list.length - 1, Math.floor(value * list.length))] as T;

export function planMeet(kind: MeetKind, dice: Dice, experience: number, leg = 1): MeetPlan {
  const luck = Array.from({ length: 10 }, () => dice());
  const [a, b, c, d] = [dice(), dice(), dice(), dice()];
  const junk = kind === 'junk' ? pick(JUNKS, a) : null;
  const release = kind === 'station' || (kind === 'telescope' && leg === 1);
  let surprise = pick(SURPRISES[kind], b);
  if (kind === 'telescope') surprise = leg === 1 ? 'wing' : leg === 3 ? 'cover' : surprise;
  // There is nothing on a glove that could break off.
  if (junk === 'glove' && surprise === 'breaks') surprise = 'spins';
  return {
    kind,
    leg,
    surprise,
    junk,
    facing: junk || kind === 'rescue' ? (0.2 + 0.6 * c) * LATCHES[toolOf(kind, junk)].angle : 0,
    spin: junk ? JUNK[junk].spin * (0.8 + 0.4 * d) : kind === 'rescue' ? 0.9 + 0.5 * d : 0,
    skill: release ? 0 : Math.min(3, Math.max(0, experience)),
    luck,
  };
}

const toolOf = (kind: MeetKind, junk: Junk | null): Tool =>
  junk ? JUNK[junk].tool : kind === 'rescue' ? 'clamp' : 'port';

/** One meeting, call by call. */
class Run {
  readonly plan: MeetPlan;
  readonly rules: Rules;
  readonly tool: Tool;
  readonly latch: Latch;
  readonly choices: readonly MeetChoice[];
  /** Only looks at what a call would take. Nobody may learn from it what the dice say. */
  readonly peeks: boolean;
  readonly track: Track;
  readonly sun: number;
  readonly sections: Section[] = [];
  readonly turns: Turning[] = [];
  gas: number;
  battery: number;
  spread: number;
  /** Degrees between the two, for things that do not turn. */
  tilt: number;
  tries = 0;
  chance: number | null = null;
  offset = 0;
  /** How much harder the light makes it at the next contact, as far as anybody can know. */
  seen = 1;
  why: Why[] = [];
  #late: Why[] = [];
  /** Something still has to be hit. */
  #aims: boolean;
  next: MeetCall | null = null;
  end: MeetEnd | null = null;
  #asked = 0;
  #thrown = 0;
  #begun = 0;

  constructor(plan: MeetPlan, choices: readonly MeetChoice[], peeks: boolean) {
    const { kind, junk, luck } = plan;
    this.plan = plan;
    this.choices = choices;
    this.peeks = peeks;
    this.tool = toolOf(kind, junk);
    this.latch = LATCHES[this.tool];
    const alone = kind === 'telescope' && plan.leg === 1;
    // The first piece of the telescope has only what it needs to turn and to open its wings.
    const rules = alone ? { ...RULES[kind], gas: 1.6, battery: 26 } : RULES[kind];
    const spread = (SPREAD[this.tool] * this.latch.offset) / (1 + 0.08 * plan.skill);
    this.rules = { ...rules, spread };
    this.gas = rules.gas;
    this.battery = rules.battery;
    this.#aims = !this.releases;
    this.spread = spread;
    this.tilt = 1.4 + 1.8 * (luck[9] ?? 0);
    this.sun = plan.surprise === 'sun' ? SUNRISE : SUN_AT[kind];
    this.track = new Track(orbitRate(rules.altitude), { ...STILL, y: this.releases ? 0 : -FAR });
    this.turns.push({ at: 0, angle: 0, rate: plan.spin });
  }

  get releases(): boolean {
    return this.plan.kind === 'station' || (this.plan.kind === 'telescope' && this.plan.leg === 1);
  }
  get now(): number {
    return this.track.end;
  }
  get spin(): number {
    return this.turns.at(-1)?.rate ?? 0;
  }

  /** True behind the call that is being looked at. What is known already may be used. */
  get #guesses(): boolean {
    return this.peeks && this.#asked >= this.choices.length;
  }
  /** A new dice. A look ahead always sees good luck. */
  luck(): number {
    const value = this.plan.luck[this.#thrown % this.plan.luck.length] ?? 0.5;
    this.#thrown += 1;
    return this.#guesses ? 0 : value;
  }

  angleAt(t: number): number {
    const last = this.turns.at(-1);
    return last ? last.angle + last.rate * (t - last.at) : 0;
  }
  turn(rate: number): void {
    this.turns.push({ at: this.now, angle: this.angleAt(this.now), rate });
  }

  /** How exactly it arrives: the more it may miss, the less. 0.6 for a new crew that does nothing special. */
  aim(seen = this.seen): number | null {
    if (!this.#aims) return null;
    const usual = SPREAD[this.tool] * this.latch.offset;
    const exact = Math.log(usual / (this.spread * seen));
    return Math.min(1, Math.max(0.06, 0.6 + 0.9 * exact));
  }

  /** Thrust takes gas, m/s. */
  use(change: number): void {
    this.gas -= fuelFor(this.rules.mass, change, GAS_ISP);
  }

  /** Everything since the last section belongs to this one. */
  section(key: string): void {
    this.battery -= (this.now - this.#begun) / 60;
    this.sections.push({
      key,
      from: this.#begun,
      to: this.now,
      gas: Math.max(0, this.gas / this.rules.gas),
      battery: Math.max(0, this.battery / this.rules.battery),
    });
    this.#begun = this.now;
  }

  ask(key: CallKey, options: readonly MeetChoice[], crew: MeetChoice): MeetChoice | null {
    this.track.wait(THINK);
    this.section('ask');
    // Whoever looks ahead only learns of the light once it is in the picture.
    if (key === 'grab' || key === 'sun') this.seen = this.#light();
    const said = this.choices[this.#asked];
    this.#asked += 1;
    if (said !== undefined) this.chance = null;
    if (said !== undefined) return options.includes(said) ? said : crew;
    if (this.peeks) return null;
    this.chance = null;
    const list = options.map((option): MeetOption => {
      const then = new Run(this.plan, [...this.choices, option], true);
      then.play();
      return {
        key: option,
        chance: then.chance,
        // The light that is waiting further on is still a surprise.
        aim: then.aim(key === 'pace' ? 1 : then.seen),
        gas: Math.max(0, then.gas / this.rules.gas),
        battery: Math.max(0, then.battery / this.rules.battery),
        minutes: (then.now - this.now) / 60,
        possible: FREE.has(option) || (then.gas > RESERVE * this.rules.gas && then.battery >= 0),
      };
    });
    const can = list.filter(({ possible }) => possible);
    const best = can.toSorted((one, two) => (two.chance ?? 0) - (one.chance ?? 0))[0]?.key;
    const usual = can.some((one) => one.key === crew) ? crew : best;
    const why =
      key === 'again' ? this.#late : key === 'grab' ? [...this.why, ...this.#lightWhy] : [];
    this.next = { key, options: list, aim: this.aim(), why, crew: usual ?? crew };
    return null;
  }

  play(): void {
    if (this.releases) this.#release();
    else this.#approach();
  }

  /** The last calls of a look ahead stop where the dice would speak. */
  #finish(outcome: MeetEnd['outcome'], cause: MeetEnd['cause'], height: number | null = null) {
    this.end = {
      outcome,
      cause,
      tries: this.tries,
      gas: Math.max(0, this.gas / this.rules.gas),
      battery: Math.max(0, this.battery / this.rules.battery),
      minutes: this.now / 60,
      height,
      ...(cause === 'missed' && { why: this.#late }),
    };
  }

  // Coming closer.

  #approach(): void {
    const { track, plan } = this;
    const { surprise } = plan;
    track.wait(20);
    this.section('far');
    const said = this.ask('pace', ['quick', 'steady', 'slow'], 'steady');
    if (!said) return;
    const pace = PACES[said] ?? { far: 0.45, near: 0.25, spread: 1 };
    this.spread *= pace.spread;
    if (said === 'quick') this.why.push('quick');
    const early = surprise === 'sun' || surprise === 'stuck';
    const stop = early ? 60 : surprise === 'cover' ? HOLD : 22;
    if (surprise !== 'cover') {
      this.use(track.go({ ...STILL, y: -stop }, pace.far, 40));
      this.section('glide');
      if (!this.#surprised()) return;
    } else {
      this.use(track.go({ ...STILL, y: -30 }, pace.far, 40));
      this.section('glide');
    }
    // The crew comes as slowly as it takes for the right side to come round.
    const way = -HOLD - track.at(this.now).place.y;
    const seconds = Math.abs(way) / pace.near;
    const later =
      this.spin > 0 ? this.#until(plan.facing, this.now + seconds + THINK + this.last) : 0;
    this.use(track.go({ ...STILL, y: -HOLD }, Math.abs(way) / (seconds + later), 25));
    this.section('close');
    this.#contact();
  }

  /** Something that nobody planned. False while the player has not said what to do about it. */
  #surprised(): boolean {
    const { track, plan } = this;
    const { surprise } = plan;
    const stop = track.at(this.now).place;
    switch (surprise) {
      case 'sun': {
        const said = this.ask('sun', ['on', 'wait'], 'wait');
        if (!said) return false;
        if (said === 'wait') {
          // It has to climb out of the picture.
          const { n } = track;
          while (sunAhead(this.sun, n, this.now) < 26) track.wait(20);
          this.use(0.06);
          this.section('sunrise');
          this.seen = 1;
        }
        return true;
      }
      case 'stuck': {
        for (let i = 0; i < 5; i++) {
          this.use(track.push({ x: 0.004, y: 0, z: 0.035 }));
          track.wait(1);
        }
        this.section('stuck');
        const said = this.ask('stuck', ['close', 'fight', 'back'], 'close');
        if (!said) return false;
        if (said === 'fight') {
          // It blows until its valve is warm again, and the others blow against it.
          this.use(0.95);
        } else if (said === 'close') {
          this.spread *= 1.18;
          this.why.push('side');
        } else {
          this.use(track.go({ ...STILL, y: stop.y - 30 }, 0.4, 25));
          track.wait(400);
        }
        this.use(track.go(stop, said === 'back' ? 0.3 : 0.08, 20));
        this.section(said === 'back' ? 'restart' : 'recover');
        return true;
      }
      case 'spins': {
        this.turn(plan.spin * 1.9);
        track.wait(8);
        this.section('spins');
        const said = this.ask('spins', ['on', 'watch', 'along'], 'watch');
        if (!said) return false;
        if (said === 'watch') {
          track.wait(330);
          this.spread *= 0.78;
          this.section('watch');
        } else if (said === 'along') {
          // Flying around it as fast as it turns: from there it stands still.
          this.use(0.85);
          track.wait(70);
          this.turns.push({ at: this.now, angle: -plan.facing * 0.2, rate: 0 });
          this.tilt = plan.facing * 0.2;
          this.section('along');
        } else this.why.push('spins');
        return true;
      }
      case 'breaks': {
        track.wait(6);
        this.section('breaks');
        const said = this.ask('breaks', ['stay', 'dodge'], 'dodge');
        if (!said) return false;
        const hit = this.luck() >= HOLDS_STILL;
        if (said === 'stay') {
          this.chance = HOLDS_STILL;
          track.wait(30);
          if (hit) {
            this.battery -= 11;
            this.spread *= 1.2;
            this.why.push('hit');
          }
          this.section(hit ? 'hit' : 'passes');
          if (this.#guesses) return true;
        } else {
          this.use(track.go({ x: 9, y: stop.y, z: 5 }, 0.45, 12));
          this.use(track.go(stop, 0.12, 20));
          this.section('dodge');
        }
        this.turn(this.spin * 1.3);
        return true;
      }
      case 'silence': {
        track.wait(4);
        this.section('silence');
        const said = this.ask('silence', ['alone', 'wait'], 'wait');
        if (!said) return false;
        if (said === 'alone') {
          this.spread *= 1.22;
          this.why.push('alone');
        } else {
          track.wait(540);
          this.spread *= 0.9;
          this.section('waits');
        }
        return true;
      }
      default:
        return true;
    }
  }

  // The last metres.

  /** Seconds for the last metres, or for the net. */
  get last(): number {
    return this.tool === 'net' ? 4.2 : (HOLD - 1) / 0.32 + 1 / 0.12;
  }
  /** Seconds after `t` until it turns that way, in degrees. */
  #until(angle: number, t: number): number {
    return ((wrap(angle - this.angleAt(t)) + 360) % 360) / this.spin;
  }

  #contact(): void {
    const { track, latch } = this;
    for (;;) {
      const turns = this.spin > 0;
      const can = turns ? ['now', 'wait', 'round'] : ['now', 'straighten', 'round'];
      const said = this.ask('grab', this.tries < 2 ? can : can.slice(0, 2), 'now');
      if (!said) return;
      if (said === 'round') {
        this.use(track.go({ ...STILL, y: -40 }, 0.4, 25));
        track.wait((2 * Math.PI) / track.n);
        // In the sunny half the wings fill the battery again.
        this.battery += (2 * Math.PI) / track.n / 60 + 16;
        this.battery = Math.min(this.battery, this.rules.battery + (this.now - this.#begun) / 60);
        this.use(track.go({ ...STILL, y: -HOLD }, 0.25, 25));
        this.section('round');
        this.spread *= 0.88;
        continue;
      }
      const { last } = this;
      if (said === 'wait') {
        // Once round at least, to see how it turns.
        track.wait(90);
        track.wait(this.#until(-3, this.now + last));
        this.spread *= 0.88;
        this.section('turn');
      } else if (said === 'straighten') {
        this.use(0.16);
        track.wait(200);
        this.tilt *= 0.35;
        this.spread *= 0.72;
        this.section('turn');
      }
      let speed = TOUCH;
      if (this.tool === 'net') {
        track.wait(last);
        speed = 1.1;
      } else {
        this.use(track.go({ ...STILL, y: -1 }, 0.32, 6));
        this.use(track.go(STILL, speed, 3, 'touches'));
      }
      this.section('last');
      const angle = turns ? Math.abs(wrap(this.angleAt(this.now))) : this.tilt;
      this.seen = this.#light();
      const spread = this.spread * this.seen;
      const turned =
        angle > latch.angle * 0.5 ? [turns ? ('turned' as const) : ('tilted' as const)] : [];
      this.#late = [...this.why, ...this.#lightWhy, ...turned];
      this.chance = chanceToHold(latch, angle, speed, spread);
      this.tries += 1;
      if (this.#guesses) return;
      const offset = offsetFrom(this.luck(), spread);
      const load = strain(latch, { offset, angle, speed });
      this.offset = offset / latch.offset;
      if (this.tool !== 'net') track.stop();
      if (load <= HALF) {
        this.turns.push({ at: this.now, angle: this.angleAt(this.now), rate: 0 });
        this.#held(load <= 1);
        return;
      }
      if (this.tool === 'net') track.wait(3);
      else {
        track.push({ x: 0.01, y: -0.11, z: 0.02 });
        track.wait(14);
        this.use(track.stop());
        // The knock turns it a little faster, or sets something still in motion for a moment.
        if (turns) this.turn(this.spin * 1.15);
      }
      this.section('missed');
      const again = this.ask('again', ['again', 'leave'], 'again');
      if (!again) return;
      if (again === 'leave') {
        track.push({ x: 0, y: -0.12, z: 0.02 });
        track.wait(80);
        this.section('leave');
        this.#finish('lost', 'missed');
        return;
      }
      this.use(track.go({ ...STILL, y: -14 }, 0.22, 20));
      this.use(track.go({ ...STILL, y: -HOLD }, 0.16, 20));
      if (turns) {
        track.wait(this.#until(this.plan.facing * 0.7, this.now + THINK + this.last));
      }
      this.section('back');
      this.spread *= 0.88;
    }
  }

  /** The Sun in the camera, or only the lamp of the craft, makes the last metres harder. */
  #light(): number {
    const sun = sunAhead(this.sun, this.track.n, this.now);
    const { altitude } = this.rules;
    return isGlare(sun, altitude) ? GLARE : isNight(sun, altitude) ? DARK : 1;
  }

  get #lightWhy(): readonly Why[] {
    return this.seen === GLARE ? ['sun'] : this.seen === DARK ? ['dark'] : [];
  }

  /** It hangs on, well or only just. What follows belongs to the job. */
  #held(well: boolean): void {
    const { track, plan, rules } = this;
    this.#aims = false;
    track.wait(12);
    this.section(well ? 'held' : 'crooked');
    if (plan.kind === 'rescue' || plan.kind === 'junk') {
      const mass = plan.junk ? JUNK[plan.junk].mass : LOST_SATELLITE.mass;
      const can = speedFrom(rules.mass + mass, rules.fuel * (well ? 1 : CROOKED), ENGINE_ISP);
      const height =
        plan.kind === 'rescue'
          ? Math.min(LOST_SATELLITE.goal, liftedBy(rules.altitude, can))
          : Math.max(BURNS_AT - 20, otherEnd(rules.altitude, -can));
      track.wait(plan.kind === 'rescue' ? 420 : 300);
      this.section(plan.kind === 'rescue' ? 'lift' : 'pull');
      // Something light comes down even if it hangs on by one corner.
      const done = well || (plan.kind === 'junk' && height <= BURNS_AT);
      this.#finish(done ? 'success' : 'partial', well ? 'held' : 'crooked', height);
      return;
    }
    if (plan.surprise === 'cover') {
      // The first piece has wings, so there is power again.
      this.battery = rules.battery;
      this.gas = Math.max(this.gas, rules.gas * 0.4);
      const open = this.#loosen('cover');
      if (open === null) return;
      if (open) track.wait(20);
      this.section(open ? 'eye' : 'half-eye');
      const good = well && open;
      this.#finish(good ? 'success' : 'partial', !well ? 'crooked' : open ? 'opened' : 'half-open');
      return;
    }
    if (plan.kind === 'dock') {
      // Until the Earth has covered the Sun, and a little longer.
      while (!isNight(sunAhead(this.sun, track.n, this.now) - 8, rules.altitude)) track.wait(20);
      this.section('evening');
      track.wait(30);
      this.section('lamps');
    } else {
      track.wait(60);
      this.section('joined');
    }
    this.#finish(well ? 'success' : 'partial', well ? 'held' : 'crooked');
  }

  // Letting go of something that unfolds.

  #release(): void {
    const { track } = this;
    track.wait(20);
    this.section('far');
    const said = this.ask('push', ['soft', 'firm'], 'soft');
    if (!said) return;
    const firm = said === 'firm';
    track.push({ x: 0, y: firm ? -0.5 : -0.12, z: 0 });
    track.wait(6);
    this.section('lets-go');
    if (firm) {
      this.turn(1.6);
      track.wait(70);
      this.use(1.05);
      this.section('tumbles');
      this.turn(0);
      track.wait(8);
    } else track.wait(390);
    this.section('leaves');
    track.wait(16);
    this.section('unfold');
    const open = this.#loosen('wing');
    if (open === null) return;
    track.wait(60);
    this.section(open ? 'unfolded' : 'half');
    this.#finish(open ? 'success' : 'partial', open ? 'opened' : 'half-open');
  }

  /**
   * A hinge or a cover that sticks. Its spring pushes with 1. How strongly it sticks, nobody
   * knows: somewhere up to `most`. Every try that fails says a little more about it.
   */
  #loosen(what: 'wing' | 'cover'): boolean | null {
    const { track } = this;
    let most = what === 'wing' ? 6.4 : 4.2;
    let sticks = 1 + (most - 1) * (this.plan.luck[8] ?? 0.5);
    let least = 1;
    let soft = 1;
    const ways = what === 'wing' ? ['shake', 'spin', 'warm'] : ['shake', 'warm'];
    this.tries = 0;
    for (;;) {
      // Nobody tries again what cannot help any more. Warmth always helps with the next try.
      const can = ways.filter((way) => way === 'warm' || pushOf(way, soft, what) > least);
      const said = this.ask(
        this.tries === 0 ? what : 'loosen',
        this.tries === 0 ? can : [...can, 'leave'],
        'shake',
      );
      if (!said) return null;
      if (said === 'leave') {
        this.section('leave');
        return false;
      }
      if (said === 'warm') {
        track.wait(780);
      } else {
        const spins = said === 'spin';
        this.use(spins ? 1.6 : 0.5);
        if (spins) this.turn(9);
        track.wait(spins ? 40 : 12);
      }
      this.section(`try-${said}`);
      const push = pushOf(said, soft, what);
      if (said === 'warm') soft *= WARMTH[what];
      const chance = Math.min(1, (Math.min(push, most) - least) / (most - least));
      this.chance = chance > 0 ? chance : null;
      if (this.#guesses) return null;
      this.tries += 1;
      if (said === 'spin') {
        this.turns.push({ at: this.now, angle: 0, rate: 0 });
      }
      if (push >= sticks) return true;
      least = Math.max(least, push);
      if (what === 'wing' && said !== 'warm') {
        // Force bends a cold hinge, and then it sticks even more.
        least += JAMS;
        most += JAMS;
        sticks += JAMS;
      }
      track.wait(4);
      this.section('stays');
    }
  }
}

/** These take next to nothing, so somebody can always say them. */
const FREE: ReadonlySet<MeetChoice> = new Set([
  'on',
  'close',
  'stay',
  'alone',
  'now',
  'leave',
  'steady',
  'soft',
  'shake',
]);
/** Nobody plans to use the last of the gas. */
const RESERVE = 0.04;

/** How stiff something frozen still is after a while in the Sun. A wing takes in more of it than a cover. */
const WARMTH = { wing: 0.34, cover: 0.42 } as const;

/** How much tighter a wing sits after somebody has pulled at it in vain. */
const JAMS = 0.9;

/** The chance that a broken piece flies past. */
const HOLDS_STILL = 0.72;

/** The meeting as far as the calls go. With all calls it has an end. */
/** How hard something that sticks is pushed, against how stiff the cold makes it. */
const pushOf = (way: MeetChoice, warmth: number, what: 'wing' | 'cover') =>
  (1 + (way === 'spin' ? 1.8 : way === 'shake' ? 1.1 : 0)) /
  (way === 'warm' ? warmth * WARMTH[what] : warmth);

export function flyMeet(plan: MeetPlan, choices: readonly MeetChoice[]): MeetFlight {
  const run = new Run(plan, choices, false);
  run.play();
  const { track, sections, turns, sun, tool, next, end, offset, rules } = run;
  return { plan, altitude: rules.altitude, track, sections, turns, sun, tool, next, end, offset };
}

/** What the player can say now. Empty when nothing is left to decide. */
export function meetChoices(plan: MeetPlan, soFar: readonly MeetChoice[]): readonly MeetChoice[] {
  const { next } = flyMeet(plan, soFar);
  return next?.options.filter(({ possible }) => possible).map(({ key }) => key) ?? [];
}

/** How it ends. The crew answers every call that the player has not. */
export function endMeet(plan: MeetPlan, choices: readonly MeetChoice[]): MeetEnd {
  const said = [...choices];
  for (;;) {
    const { next, end } = flyMeet(plan, said);
    if (end) return end;
    said.push(next?.crew ?? 'leave');
  }
}

/** The push that a satellite needs to be safe, m/s. Used by the texts and the tests. */
export const LIFT = liftCost(RULES.rescue.altitude, LOST_SATELLITE.goal);

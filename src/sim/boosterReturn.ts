import { EARTH, STANDARD_GRAVITY } from '../data/bodies.ts';
import { airAt } from './reentry.ts';
import { flowOf } from './rocketEquation.ts';

/**
 * The way back of a first stage, from the moment it lets go of the rocket until it stands. It turns
 * round, may fly back to the coast, brakes before the air gets thick, steers with fins and lands on
 * its engine. The same stage, start, orders and luck always give the same flight.
 *
 * As in rocketAscent.ts all motion is in one plane, seen from space: x points up at the pad, y in
 * the direction of the launch. Kilometres, kilograms and seconds there; everything about the place
 * of the landing is in metres.
 *
 * Compared with what is known of Falcon 9 (tests/unit/booster-return.test.ts):
 * - at separation it did 6650 km/h on a flight that could be steered to a ship nearby (CRS-8) and
 *   8350 km/h on a heavy one (JCSAT-14), and its entry burn lies between about 70 and 40 km:
 *   https://en.wikipedia.org/wiki/Falcon_9_first-stage_landing_tests
 * - the entry burn lasted 20 s on CRS-4 and 40 s on Orbcomm: AIAA 2017-5295, Georgia Tech
 */
export interface ReturnStage {
  /** kg with legs, fins and everything else, but without propellant. */
  readonly mass: number;
  /** kg that it has left when it lets go. */
  readonly propellant: number;
  readonly engines: number;
  /** N of one engine in empty space and at the ground. */
  readonly thrust: number;
  readonly seaThrust: number;
  /** s */
  readonly isp: number;
  readonly leastThrottle: number;
  /** m */
  readonly length: number;
  readonly width: number;
  /** m above the ground at which the empty stage has its weight, and from its axis to a foot. */
  readonly middle: number;
  readonly foot: number;
}

export interface ReturnStart {
  /** Seconds since the launch. The pad has turned on since then. */
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly latitude: number;
  readonly polar?: boolean;
}

/** `field` lies beside the pad, `ship` waits where the stage comes down anyway. */
export type ReturnPlace = 'field' | 'ship';

/** What the computer on board wants to do, worked out before the flight. */
export interface ReturnOrders {
  readonly place: ReturnPlace;
  /** Seconds of the burn back to the coast and of the burn before the air. */
  readonly back: number;
  readonly entry: number;
  /** m along the ground from the pad. */
  readonly target: number;
  /** What the flight should look like, to steer after. */
  readonly path: readonly ReturnSample[];
}

/** What nobody can know before. All of it is zero on a perfect day. */
export interface ReturnLuck {
  /** m/s along the path: near the ground, and high up where it blows harder. */
  readonly wind: number;
  readonly high: number;
  /** A gust in the last seconds, m/s. */
  readonly gust: number;
  /** The engine takes so much longer to light, s. */
  readonly late: number;
  /** No engine lights for the landing. */
  readonly dark: boolean;
  /** The throttle follows only after so many more seconds. */
  readonly sticky: number;
  /** The fins stop moving below this height, km. 0 means never. */
  readonly stiff: number;
  /** The height is measured wrong by this much, m. */
  readonly bias: number;
  /** m by which it misjudges where it is. */
  readonly drift: number;
  /** m/s with which the deck comes up to meet it. */
  readonly heave: number;
  /** How well it is under control, from 0 on the first try to 1. */
  readonly grip: number;
  /** m beside the place, if somebody decided to give it up. */
  readonly aside: number;
}
export const PERFECT: ReturnLuck = {
  wind: 0,
  high: 0,
  gust: 0,
  late: 0,
  dark: false,
  sticky: 0,
  stiff: 0,
  bias: 0,
  drift: 0,
  heave: 0,
  grip: 1,
  aside: 0,
};

export type ReturnPhase = 'turn' | 'back' | 'coast' | 'entry' | 'fall' | 'landing' | 'down';
export interface ReturnSample {
  /** Seconds after the separation. */
  readonly t: number;
  /** km above the ground, and m along the ground from the pad. */
  readonly altitude: number;
  readonly range: number;
  /** m/s against the ground: downwards, and along the ground. */
  readonly sinks: number;
  readonly along: number;
  /** How far it leans over from upright, rad. Positive leans its top forward. */
  readonly tilt: number;
  /** Share of the thrust of one engine, how many of them burn. */
  readonly throttle: number;
  readonly burning: number;
  /** What the fins are asked for, -1 to 1. */
  readonly fins: number;
  /** kPa, and W/m² at the tail. */
  readonly pressure: number;
  readonly heat: number;
  /** kg */
  readonly propellant: number;
  readonly phase: ReturnPhase;
}
export type ReturnEventKind =
  | 'back'
  | 'back-off'
  | 'highest'
  | 'entry'
  | 'entry-off'
  | 'hottest'
  | 'landing'
  | 'dry'
  | 'stiff'
  | 'burnt'
  | 'down';
export interface ReturnEvent {
  readonly t: number;
  readonly kind: ReturnEventKind;
}
export interface Touchdown {
  /** m/s against the deck, downwards and sideways. */
  readonly sinks: number;
  readonly along: number;
  /** rad */
  readonly tilt: number;
  /** m beside the middle of the place. */
  readonly miss: number;
}
export interface ReturnFlight {
  readonly end: 'down' | 'burnt';
  readonly touchdown: Touchdown;
  readonly samples: readonly ReturnSample[];
  readonly events: readonly ReturnEvent[];
  /** kg left at the end, and burnt for each part of the way. */
  readonly left: number;
  readonly used: { readonly back: number; readonly entry: number; readonly landing: number };
  /** km, W/m², kPa */
  readonly highest: number;
  readonly strongestHeat: number;
  readonly strongestAir: number;
  /** The engine was asked to burn and had nothing left. */
  readonly dry: boolean;
  /** m along the ground from the pad. */
  readonly range: number;
  readonly time: number;
}

const DAY = 86164.1;
/** Seconds to turn round with small jets of cold gas before an engine burns again. */
export const TURNS = 9;
/** km at which the stage lights its engines to go gently into the air. */
const ENTRY_FROM = 62;
/** Sutton and Graves, as in reentry.ts, and what the metal around the engines stands, W/m². */
const HEATING = 1.7415e-4;
export const STANDS_HEAT = 8e4;
/** The orders keep a distance from that. */
const CAREFUL = 0.66;
/** Seconds between the order and the full thrust of an engine. The computer knows this. */
export const LIGHTS = 0.9;
/** m/s with which it wants to touch down. */
const SOFT = 1.3;
/** How far the body can be turned against the air, rad, and how far it may lean on its engine. */
const ANGLE = 0.12;
const LEAN = 0.2;
/** A burning jet pushes most of the air out of the way. */
const SHELTER = 0.3;
const LONGEST = 1500;
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

/** Drag of a stage that falls with its engines first and its grid fins out, by the speed of sound. */
const blunt = (mach: number) => (mach < 0.8 ? 1.15 : mach < 1.4 ? 1.15 + 1.25 * (mach - 0.8) : 1.9);

/** Engines for the two high burns. */
export const enginesBack = (engines: number): number => Math.max(1, Math.round(engines / 3));

/** Engines for the landing: one, or the fewest that can stop this weight with some to spare. */
export function enginesDown(stage: ReturnStage, mass: number): number {
  let few = 1;
  while (few < stage.engines && few * stage.seaThrust < 1.75 * mass * STANDARD_GRAVITY) few++;
  // Two would push from one side, so it takes three where there are enough.
  return few === 2 && stage.engines > 2 ? 3 : few;
}

/** Thrust at its lowest against the weight at the landing. Above 1 it cannot hover. */
export const liftAtLanding = (stage: ReturnStage): number =>
  (enginesDown(stage, stage.mass * 1.04) * stage.seaThrust * stage.leastThrottle) /
  (stage.mass * 1.04 * STANDARD_GRAVITY);

/** One way back. Without `orders` for the target it lands wherever it comes down. */
export function flyBack(
  stage: ReturnStage,
  start: ReturnStart,
  orders: Pick<ReturnOrders, 'back' | 'entry'> & Partial<ReturnOrders>,
  luck: ReturnLuck = PERFECT,
  record = false,
  /** Times as long steps, to see quickly how much propellant it takes. */
  coarse = 1,
): ReturnFlight {
  const spin =
    start.polar === true ? 0 : ((2 * Math.PI) / DAY) * Math.cos((start.latitude * Math.PI) / 180);
  const area = (Math.PI / 4) * stage.width ** 2;
  const side = stage.length * stage.width;
  const flow = flowOf(stage);
  const many = enginesBack(stage.engines);
  // Sideways push of the air for each unit of pressure when it is turned by `ANGLE`.
  const lifts = 2 * ANGLE * area + 1.2 * side * ANGLE ** 2;

  let { x, y, vx, vy } = start;
  let t = 0;
  let left = stage.propellant;
  let phase = 'turn' as ReturnPhase;
  let target = orders.target;
  let throttle = 0;
  let tilt = 0;
  let asked = Infinity;
  let turnedOff = false;
  let burnt = 0;
  let dry = false;
  let fins = 0;
  let heatNow = 0;
  let pressure = 0;
  let strongestHeat = 0;
  let strongestAir = 0;
  let hottest = 0;
  let highest = 0;
  let top = false;
  let stiff = false;
  let end = null as ReturnFlight['end'] | null;
  const used = { back: 0, entry: 0, landing: 0 };
  const samples: ReturnSample[] = [];
  const events: ReturnEvent[] = [];
  const event = (kind: ReturnEventKind, at = t) => {
    if (record) events.push({ t: at, kind });
  };
  let last = -Infinity;
  let burnEnds = Infinity;
  /** Engines for the landing. */
  let few = 1;

  // The place in the terms of somebody who stands below it.
  let altitude = 0;
  let sinks = 0;
  let along = 0;
  let range = 0;
  let r = 0;
  const look = () => {
    r = Math.hypot(x, y);
    const [ux, uy] = [x / r, y / r];
    altitude = r - EARTH.radius;
    sinks = -(vx * ux + vy * uy) * 1000;
    along = (vy * ux - vx * uy - r * spin) * 1000;
    range = (Math.atan2(y, x) - spin * (start.t + t)) * EARTH.radius * 1000;
  };
  look();
  const past = orders.path ?? [];
  let mark = past.length - 1;

  while (end === null) {
    const mass = stage.mass + left;
    const air = airAt(altitude);
    const thin = air / 1.225;
    const full = stage.thrust - (stage.thrust - stage.seaThrust) * thin;
    const low = altitude < 4;
    const wind = low
      ? luck.wind + (altitude < 0.09 ? luck.gust : 0)
      : altitude < 16
        ? luck.high
        : 0;
    const blows = along - wind;
    const speed = Math.hypot(sinks, blows);
    pressure = 0.0005 * air * speed * speed;
    heatNow = HEATING * Math.sqrt(air / (stage.width / 2)) * speed ** 3;
    if (altitude > highest) highest = altitude;
    if (!top && sinks > 0) {
      top = true;
      event('highest');
    }
    if (heatNow > strongestHeat) [strongestHeat, hottest] = [heatNow, t];
    if (pressure > strongestAir && altitude < 60 && top) strongestAir = pressure;
    if (heatNow > STANDS_HEAT * 1.15 && altitude < ENTRY_FROM && top) {
      event('burnt');
      end = 'burnt';
      break;
    }

    // What happens next.
    let dt =
      altitude > 75 ? 2 : altitude > 15 ? 0.25 * coarse : phase === 'landing' ? 0.05 : 0.1 * coarse;
    if (phase === 'turn' && t >= TURNS) {
      phase = orders.back > 0 ? 'back' : 'coast';
      if (phase === 'back') {
        event('back');
        burnEnds = t + orders.back;
      }
    }
    if (phase === 'back' && (t >= burnEnds - 1e-6 || left <= 0)) {
      event('back-off');
      phase = 'coast';
    }
    if (phase === 'coast' && top && altitude < ENTRY_FROM) {
      if (orders.entry > 0) {
        phase = 'entry';
        event('entry');
        burnEnds = t + orders.entry;
      } else phase = 'fall';
    }
    if (phase === 'entry' && (t >= burnEnds - 1e-6 || left <= 0)) {
      event('entry-off');
      phase = 'fall';
    }
    let burning = 0;
    if (phase === 'back' || phase === 'entry') {
      burning = left > 0 ? many : 0;
      throttle = burning > 0 ? 1 : 0;
      dt = Math.min(dt, 0.5, Math.max(1e-6, burnEnds - t));
    } else if (phase !== 'landing') throttle = 0;
    if (left <= 0 && (phase === 'back' || phase === 'entry' || phase === 'landing') && !dry) {
      dry = true;
      event('dry');
    }

    const height = altitude * 1000 + (phase === 'landing' || altitude < 5 ? luck.bias : 0);
    if (phase === 'fall' && altitude < 12 && sinks > 0) {
      const share = stage.leastThrottle + 0.5 * (1 - stage.leastThrottle);
      few = enginesDown(stage, mass);
      const needs = stopsIn(sinks, share, mass) + sinks * LIGHTS;
      // As long as the air brakes harder than the engine would, it can wait. Fire keeps the air away.
      const brakes = (1 - SHELTER) * 0.5 * air * sinks * sinks * blunt(sinks / 310) * area;
      if (height <= needs && brakes < few * stage.seaThrust * share) {
        phase = 'landing';
        asked = t + LIGHTS + luck.late;
        dt = 0.05;
        event('landing');
      }
    }

    // Sideways: fins high up, the leaning engine near the ground.
    if (!stiff && luck.stiff > 0 && altitude < luck.stiff && phase !== 'turn' && top) {
      stiff = true;
      event('stiff');
    }
    let push = 0;
    if (phase !== 'fall') fins *= 0.9;
    if (phase === 'fall' && top && past.length > 0) {
      while (mark > 0 && (past[mark]?.altitude ?? 0) < altitude) mark--;
      while (mark + 1 < past.length && (past[mark + 1]?.altitude ?? 0) > altitude) mark++;
      const [a, b] = [past[mark], past[mark + 1] ?? past[mark]];
      if (a && b && !stiff) {
        const s = a.altitude > b.altitude ? (a.altitude - altitude) / (a.altitude - b.altitude) : 0;
        const off = range + luck.drift - (a.range + (b.range - a.range) * s) - aside(altitude);
        const faster = along - (a.along + (b.along - a.along) * s);
        const time = Math.max(3, (altitude * 1000) / Math.max(60, sinks));
        const wants = -(3.4 * off) / (time * time) - (3 * faster) / time;
        const can = (pressure * 1000 * lifts) / mass;
        const now = clamp(wants / Math.max(can, 1e-6), -1, 1);
        fins += (now - fins) * clamp(dt / (0.3 + 0.7 * (1 - luck.grip)), 0, 1);
        push = can * fins;
      }
    }
    if (phase === 'landing') {
      target ??= range + along * 0.55 * (height / Math.max(20, sinks));
      const lit = t >= asked && !luck.dark && left > 0 && !turnedOff;
      const goal = target + aside(altitude) - luck.drift;
      let wanted = 0;
      if (lit) {
        const slower = (Math.max(0, sinks) ** 2 - SOFT ** 2) / (2 * Math.max(0.25, height));
        const drag = (0.5 * air * sinks * sinks * blunt(sinks / 330) * area * SHELTER) / mass;
        wanted = clamp(
          ((slower + STANDARD_GRAVITY - drag) * mass) / (few * full),
          stage.leastThrottle,
          1,
        );
        burning = few;
        // An engine that cannot run any lower would carry it up again.
        if (sinks < 0.3) turnedOff = true;
      }
      const follows = 0.12 + luck.sticky;
      if (!lit) throttle = 0;
      else if (throttle === 0) throttle = wanted;
      else throttle += (wanted - throttle) * clamp(dt / follows, 0, 1);
      const has = (few * full * throttle) / mass;
      const time = Math.max(0.9, (2 * Math.max(0, height)) / Math.max(4, sinks + SOFT));
      const off = range - goal;
      const wants = has > 0 ? -((6 * off) / (time * time) + (4 * along) / time) : 0;
      const most = LEAN * smooth(0.5, 22, height) + 0.012;
      const lean = has > 0 ? clamp(Math.asin(clamp(wants / has, -1, 1)), -most, most) : tilt;
      // A clumsy computer answers late, and so it swings from one side to the other.
      const answers = 0.22 + 0.75 * (1 - luck.grip) + luck.sticky * 0.7;
      tilt += clamp((lean - tilt) * clamp(dt / answers, 0, 1), -0.35 * dt, 0.35 * dt);
      push = has * Math.sin(tilt) - (0.5 * air * blows * Math.abs(blows) * side * 0.9) / mass;
      if (!stiff) fins = clamp(-tilt * 7, -1, 1);
    } else if (phase === 'fall') {
      // It falls along its own path, a little turned to steer.
      const lie = Math.atan2(-blows, Math.max(1, sinks));
      tilt = lie + fins * ANGLE;
    } else if (phase === 'entry' || phase === 'coast')
      tilt = Math.atan2(-along, Math.max(1, sinks));
    else tilt = -Math.PI / 2;

    const burns = burning > 0 && left > 0;
    if (record) {
      const every = altitude < 0.4 ? 0.05 : altitude < 12 ? 0.2 : phase === 'entry' ? 0.5 : 1;
      if (t - last >= every - 1e-6) {
        last = t;
        note(burns ? burning : 0);
      }
    }

    // All pushes in m/s²: up, and along the ground.
    let up = 0;
    let on = push;
    if (burns) {
      const has = (burning * full * throttle) / mass;
      if (phase === 'back') on -= has;
      else if (phase === 'entry') {
        const v = Math.hypot(sinks, along);
        up += (has * sinks) / v;
        on -= (has * along) / v;
      } else up += has * Math.cos(tilt);
    }
    const drag = ((0.5 * air * speed * blunt(speed / 310) * area) / mass) * (burns ? SHELTER : 1);
    up += drag * sinks;
    if (phase !== 'landing') on -= drag * blows;
    // One step with the middle of it known, which is exact enough at these sizes.
    const gravity = EARTH.mu / (r * r);
    const [ux, uy] = [x / r, y / r];
    const ax = (up / 1000 - gravity) * ux - (on / 1000) * uy;
    const ay = (up / 1000 - gravity) * uy + (on / 1000) * ux;
    if (altitude * 1000 < sinks * dt) dt = Math.max(1e-4, (altitude * 1000) / Math.max(0.1, sinks));
    const [mx, my] = [x + (vx * dt) / 2, y + (vy * dt) / 2];
    const mr = Math.hypot(mx, my);
    const pull = EARTH.mu / (mr * mr * mr);
    const [gx, gy] = [-pull * mx, -pull * my];
    const fx = ax + gravity * ux + gx;
    const fy = ay + gravity * uy + gy;
    x += vx * dt + (fx * dt * dt) / 2;
    y += vy * dt + (fy * dt * dt) / 2;
    vx += fx * dt;
    vy += fy * dt;
    t += dt;
    if (burns) {
      const gone = Math.min(left, burning * flow * throttle * dt);
      left -= gone;
      burnt += gone;
      if (phase === 'back' || phase === 'entry' || phase === 'landing') used[phase] += gone;
    }
    look();
    if (altitude <= 0.00005 || t > LONGEST) {
      altitude = 0;
      phase = 'down';
      event('down');
      end = 'down';
    }
  }
  note(0);
  event('hottest', hottest);
  events.sort((a, b) => a.t - b.t);
  return {
    end,
    touchdown: {
      sinks: sinks + luck.heave,
      along,
      tilt,
      miss: range - (target ?? range),
    },
    samples,
    events,
    left: stage.propellant - burnt,
    used,
    highest,
    strongestHeat,
    strongestAir,
    dry,
    range: target ?? range,
    time: t,
  };

  /** Giving up means to steer beside the place, in time. */
  function aside(height: number): number {
    return height < 8 ? luck.aside : 0;
  }
  function note(engines: number): void {
    if (!record) return;
    samples.push({
      t,
      altitude,
      range,
      sinks,
      along,
      tilt,
      throttle: engines > 0 ? throttle : 0,
      burning: engines,
      fins,
      pressure,
      heat: heatNow,
      propellant: left,
      phase,
    });
  }
  /** m that it needs to stop, with an engine that gives this share of its thrust. */
  function stopsIn(from: number, share: number, mass: number): number {
    let v = from;
    let way = 0;
    let m = mass;
    const h = 0.25;
    for (let i = 0; i < 400 && v > SOFT; i++) {
      const drag = (0.5 * 1.1 * v * v * blunt(v / 330) * area * SHELTER) / m;
      const slower = (few * stage.seaThrust * share) / m + drag - STANDARD_GRAVITY;
      if (slower <= 0.05) return 1e9;
      way += v * h - (slower * h * h) / 2;
      v -= slower * h;
      m -= few * flow * share * h;
    }
    return way;
  }
}

const smooth = (from: number, to: number, x: number) => {
  const s = clamp((x - from) / (to - from), 0, 1);
  return s * s * (3 - 2 * s);
};

/**
 * What the computer decides on the ground: the shortest burn that keeps the tail cool enough, and
 * for the field the burn that brings it back to the coast. Null if no burn does.
 */
export function orderReturn(
  stage: ReturnStage,
  start: ReturnStart,
  place: ReturnPlace,
  /** Only to see how much propellant it takes. */
  rough = false,
): ReturnOrders | null {
  let back = 0;
  let entry = 0;
  const fly = (orders: Pick<ReturnOrders, 'back' | 'entry'>) =>
    flyBack(stage, start, orders, PERFECT, false, rough ? 2.5 : 1);
  const many = enginesBack(stage.engines);
  const most = stage.propellant / (many * flowOf(stage));
  for (let round = 0; round < (place === 'field' ? (rough ? 2 : 3) : 1); round++) {
    if (place === 'field') {
      let [low, high] = [0, most];
      const lands = (seconds: number) => fly({ back: seconds, entry }).range;
      if (lands(high) > 0) return null;
      for (let i = 0; i < (rough ? 9 : 22); i++) {
        const middle = (low + high) / 2;
        if (lands(middle) > 0) low = middle;
        else high = middle;
      }
      back = (low + high) / 2;
    }
    const heatAfter = (seconds: number) => fly({ back, entry: seconds }).strongestHeat;
    let [low, high] = [0, Math.max(0, most - back)];
    // From some point on a longer burn does not make it any cooler, it only empties the tanks. If
    // the careful limit lies beyond that point, the shortest burn that gets as cool will do.
    const limit = Math.max(STANDS_HEAT * CAREFUL, heatAfter(high) * 1.02);
    if (heatAfter(0) < limit) high = 0;
    else
      for (let i = 0; i < (rough ? 7 : 12); i++) {
        const middle = (low + high) / 2;
        if (heatAfter(middle) < limit) high = middle;
        else low = middle;
      }
    entry = high;
  }
  if (place === 'field' && !rough) {
    // The last burn has moved the place a little.
    let [low, high] = [back * 0.9, Math.min(most, back * 1.1)];
    for (let i = 0; i < 24; i++) {
      const middle = (low + high) / 2;
      if (fly({ back: middle, entry }).range > 0) low = middle;
      else high = middle;
    }
    back = (low + high) / 2;
  }
  const flight = flyBack(stage, start, { back, entry }, PERFECT, !rough);
  return { place, back, entry, target: flight.range, path: flight.samples };
}

/** Share of the propellant for the way back that nobody plans to use. */
const SPARE = 0.1;
/** m/s at which a computer that plans well still touches down. */
const GOOD = 5;
/**
 * kg that a stage has to keep for its way back, with a little to spare. Null if it can never come
 * back, for example because its engine is too strong to land gently.
 */
export function keepFor(stage: ReturnStage, start: ReturnStart, place: ReturnPlace): number | null {
  const enough = (propellant: number) => {
    const now = { ...stage, propellant };
    const orders = orderReturn(now, start, place, true);
    if (!orders) return false;
    const { end, dry, strongestHeat, touchdown } = flyBack(now, start, orders, PERFECT, false, 2.5);
    return end === 'down' && !dry && strongestHeat < STANDS_HEAT * 0.9 && touchdown.sinks < GOOD;
  };
  let low = 0;
  let high = stage.mass * (place === 'field' ? 2 : 0.8);
  while (!enough(high)) {
    low = high;
    high *= 1.7;
    if (high > stage.mass * 7) return null;
  }
  for (let i = 0; i < 5; i++) {
    const middle = (low + high) / 2;
    if (enough(middle)) high = middle;
    else low = middle;
  }
  return high * (1 + SPARE);
}

/** Whether a stage that touches down like this stays on its feet. `slope` is the lean of the deck. */
export function staysUp(
  { middle, foot, length }: Pick<ReturnStage, 'middle' | 'foot' | 'length'>,
  { along, tilt }: Pick<Touchdown, 'along' | 'tilt'>,
  slope = 0,
): boolean {
  // One foot stops, and the rest turns around it. It falls if it has enough swing to lift its
  // weight over that foot.
  const arm = Math.hypot(middle, foot);
  const free = Math.atan2(foot, middle) - Math.abs(tilt) - Math.abs(slope);
  if (free <= 0) return false;
  const turning = (Math.abs(along) * middle) / (length ** 2 / 12 + arm ** 2);
  const swing = ((length ** 2 / 12 + arm ** 2) * turning ** 2) / 2;
  return swing < STANDARD_GRAVITY * arm * (1 - Math.cos(free));
}

/** The state at any moment, between two samples. Before the start and after the end it stands still. */
export function returnAt(samples: readonly ReturnSample[], t: number): ReturnSample {
  const first = samples[0];
  const last = samples.at(-1);
  if (!first || !last) throw new Error('This flight was not recorded.');
  if (t <= first.t) return first;
  if (t >= last.t) return last;
  let [low, high] = [0, samples.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((samples[middle]?.t ?? 0) <= t) low = middle;
    else high = middle;
  }
  const [a, b] = [samples[low] ?? first, samples[high] ?? last];
  const s = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const mix = (one: number, two: number) => one + (two - one) * s;
  return {
    ...a,
    t,
    altitude: mix(a.altitude, b.altitude),
    range: mix(a.range, b.range),
    sinks: mix(a.sinks, b.sinks),
    along: mix(a.along, b.along),
    tilt: mix(a.tilt, b.tilt),
    throttle: mix(a.throttle, b.throttle),
    fins: mix(a.fins, b.fins),
    pressure: mix(a.pressure, b.pressure),
    heat: mix(a.heat, b.heat),
    propellant: mix(a.propellant, b.propellant),
  };
}

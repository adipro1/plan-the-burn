import { EARTH, STANDARD_GRAVITY } from '../data/bodies.ts';
import { airDensity } from './ascent.ts';

/**
 * The climb of a rocket that the player has designed: one to four stages, strapped-on boosters,
 * and everything that can go wrong. The same rocket, goal, lean and failures always give the same
 * flight. The autopilot steers, but it cannot save a rocket that is too weak, too thin or without
 * fins: how a flight ends comes from the forces alone.
 *
 * As in ascent.ts all motion is in one plane, seen from space: x points up at the pad, y points in
 * the direction of the launch. Kilometres, kilograms and seconds; thrust in N, pressure in kPa.
 */
export interface RocketStage {
  /** kg without propellant, with everything that falls away with it. */
  readonly dryMass: number;
  readonly propellant: number;
  readonly engines: number;
  /** N of one engine in empty space and at the ground, where the air presses against it. */
  readonly thrust: number;
  readonly seaThrust: number;
  /** Specific impulse in empty space, s. */
  readonly isp: number;
  /** Smallest share of its thrust that an engine can run at. 1 means that it cannot throttle. */
  readonly leastThrottle: number;
  /** How often the engines can start again after the first time. */
  readonly restarts: number;
  /** The engines can swing to steer. */
  readonly steers: boolean;
  /** m */
  readonly length: number;
}

export interface RocketBoosters {
  readonly count: number;
  /** All of these are for one booster. */
  readonly dryMass: number;
  readonly propellant: number;
  readonly thrust: number;
  readonly seaThrust: number;
  readonly isp: number;
}

export interface RocketBody {
  readonly stages: readonly RocketStage[];
  readonly boosters: RocketBoosters | null;
  readonly payload: number;
  readonly fairing: number;
  /** m, nose and payload included. */
  readonly length: number;
  /** m, at the widest place. */
  readonly width: number;
  /** m² of all fins together. */
  readonly finArea: number;
  /** Pressure of the oncoming air at which it breaks, kPa. */
  readonly strongestAir: number;
  /** The engines throttle down, as far as they can, to stay below this, g. */
  readonly strongestPush: number;
}

export interface RocketGoal {
  /** `height` flies nearly straight up and falls back. */
  readonly kind: 'orbit' | 'height';
  /** Lowest and highest point of the wanted orbit above the ground, km. */
  readonly perigee: number;
  readonly apogee: number;
  /** degrees */
  readonly latitude: number;
  /** Over the poles, the turn of the Earth does not help. */
  readonly polar?: boolean;
}

export type FailureKind =
  | 'explosion'
  | 'booster-explosion'
  | 'engine-stop'
  | 'weak-engine'
  | 'leak'
  | 'stuck-joint'
  | 'stuck-fairing'
  | 'loose-fin'
  | 'drift';
export interface RocketFailure {
  readonly kind: FailureKind;
  /** Counted from 0. */
  readonly stage: number;
  /** Seconds after this stage has started. */
  readonly after: number;
}

export type RocketEnd =
  | 'orbit'
  | 'wrong-orbit'
  | 'height'
  | 'no-liftoff'
  | 'tipped-over'
  | 'broke-up'
  | 'exploded'
  | 'fell-back';

export type RocketPhase = 'pad' | 'burn' | 'gap' | 'coast' | 'orbit' | 'fall';

export interface RocketSample {
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** Where the nose points, as an angle in the plane, rad. */
  readonly nose: number;
  readonly mass: number;
  /** Share of the full thrust of the burning stage, 0 to 1. */
  readonly throttle: number;
  readonly phase: RocketPhase;
  /** The lowest stage that is still there. */
  readonly stage: number;
  readonly boosters: boolean;
  readonly fairing: boolean;
  /** Pressure of the oncoming air, kPa. */
  readonly pressure: number;
}

export type RocketEventKind =
  | 'lift-off'
  | 'strongest-air'
  | 'boosters-away'
  | 'burnout'
  | 'separation'
  | 'ignition'
  | 'fairing-away'
  | 'cutoff'
  | 'highest'
  | 'failure'
  | 'burns-up'
  | 'impact'
  | 'end';
export interface RocketEvent {
  readonly t: number;
  readonly kind: RocketEventKind;
  readonly stage: number;
}

export interface RocketFlight {
  readonly end: RocketEnd;
  /** Empty unless the flight was recorded. */
  readonly samples: readonly RocketSample[];
  readonly events: readonly RocketEvent[];
  /** The orbit at the end, km above the ground. Null for a flight that comes down again. */
  readonly orbit: { readonly perigee: number; readonly apogee: number } | null;
  /** km */
  readonly highest: number;
  readonly strongestAir: {
    readonly pressure: number;
    readonly t: number;
    readonly altitude: number;
  };
  /** g */
  readonly strongestPush: number;
  /** m/s that are left after the goal is reached, or, below zero, that are missing. */
  readonly margin: number;
  /** The payload is where it should be and has been let go. */
  readonly delivered: boolean;
  /** The failures that had an effect. */
  readonly failures: readonly RocketFailure[];
  readonly time: number;
}

/** One turn of the Earth against the stars, s. */
const DAY = 86164.1;
/** Engines are measured against the air pressure at the ground, which falls like the density. */
const AIR_AT_SEA = 1.225;
const SOUND = 0.3;
/** Above this the air is too thin to matter for a climb of minutes, km. */
const NO_AIR = 180;
/** Seconds from the end of one stage to the start of the next. It falls away halfway. */
const GAP = 3;
/** km. Above it the air no longer heats the payload. */
const FAIRING_HEIGHT = 110;
/** A round orbit on the way, from which the last stage climbs on, km. */
const PARKING = 200;
/** Any lower, and the air pulls it down within a few rounds, km. */
export const LOWEST_ORBIT = 130;
/** The clamps let go only of a rocket that really wants to leave. */
export const LEAST_LIFT = 1.05;
/** How far a flight without steering leans from the start, out to sea, rad. */
const RAIL_LEAN = 0.03;
/** How far engines swing, rad, and a gust of wind, km/s. */
const SWING = 0.1;
const GUST = 0.012;
/** Speed at which a rocket turns over after take-off, km/s, and how long it takes, s. */
const TURN_SPEED = 0.055;
const TURN_TIME = 9;
/** rad/s */
const TURN_RATE = 0.03;
/** m/s by which a confused autopilot misses the right speed. */
const DRIFT = 90;
const LONGEST = 4 * 3600;

const smooth = (x: number) => {
  const s = Math.min(1, Math.max(0, x));
  return s * s * (3 - 2 * s);
};
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

/** How badly a rocket slips through the air: worst around the speed of sound. `mach` is a number. */
export function dragAt(mach: number): number {
  if (mach < 0.8) return 0.3;
  if (mach < 1.1) return 0.3 + ((mach - 0.8) / 0.3) * 0.25;
  if (mach < 5) return 0.55 - ((mach - 1.1) / 3.9) * 0.3;
  return 0.25;
}

/** Energy per kg of an orbit between two heights, km²/s². */
const energyOf = (perigee: number, apogee: number) =>
  -EARTH.mu / (2 * EARTH.radius + perigee + apogee);

const flowOf = (engine: { thrust: number; isp: number }) =>
  engine.thrust / (engine.isp * STANDARD_GRAVITY);

export interface FlyOptions {
  readonly failures?: readonly RocketFailure[];
  /** Keep the path. Without it only the result counts, and the flight stops as soon as it is known. */
  readonly record?: boolean;
}

/** One flight, with a fixed first lean (rad) that `planLean` finds. */
export function flyRocket(
  body: RocketBody,
  goal: RocketGoal,
  lean: number,
  { failures = [], record = false }: FlyOptions = {},
): RocketFlight {
  const { stages, boosters } = body;
  const last = stages.length - 1;
  const spin =
    goal.polar === true ? 0 : ((2 * Math.PI) / DAY) * Math.cos((goal.latitude * Math.PI) / 180);
  const area = (Math.PI / 4) * body.width ** 2;

  // An orbit higher than the parking orbit takes two burns, if the last stage can start again.
  const twice = goal.perigee > PARKING + 20 && (stages[last]?.restarts ?? 0) > 0;
  const aimAltitude = twice ? PARKING : goal.perigee;
  const aimRadius = EARTH.radius + aimAltitude;
  let aimEnergy = energyOf(aimAltitude, goal.apogee);
  const finalEnergy = energyOf(goal.perigee, goal.apogee);
  const aimSpeed = Math.sqrt(2 * (aimEnergy + EARTH.mu / aimRadius));

  let x: number = EARTH.radius;
  let y = 0;
  let vx = 0;
  let vy = EARTH.radius * spin;
  let t = 0;
  let nose = 0;
  let stage = 0;
  const left = stages.map((one) => one.propellant);
  let boosterLeft = boosters?.propellant ?? 0;
  let withBoosters = boosters !== null && boosters.count > 0;
  let withFairing = body.fairing > 0;
  let mass =
    stages.reduce((sum, one) => sum + one.dryMass + one.propellant, 0) +
    body.fairing +
    body.payload +
    (withBoosters && boosters ? boosters.count * (boosters.dryMass + boosters.propellant) : 0);

  let phase: RocketPhase = 'pad';
  let burn: 'first' | 'second' = 'first';
  let started = 0;
  let phaseEnds = Infinity;
  let separated = true;
  let turning = -1;
  let running = stages.map((one) => one.engines);
  /** Share of the thrust that weak engines give, by stage. */
  const strength = stages.map(() => 1);
  /** kg/s that a leak loses. */
  let leaking = 0;
  let fins = body.finArea;
  let tip = 0.004;
  let tipRate = 0;
  let delivered = true;
  let stuck = false;
  const open = [...failures].toSorted((a, b) => a.stage - b.stage || a.after - b.after);
  const happened: RocketFailure[] = [];

  const samples: RocketSample[] = [];
  const events: RocketEvent[] = [];
  const event = (kind: RocketEventKind) => {
    if (record) events.push({ t, kind, stage });
  };
  let end: RocketEnd | null = null;
  let highest = 0;
  let topSeen = false;
  let peak = 0;
  let peakTime = 0;
  let peakAltitude = 0;
  let push = 0;
  let margin = 0;
  let orbit: RocketFlight['orbit'] = null;

  // What acts during one step. The function below reads it four times for every step.
  let thrustX = 0;
  let thrustY = 0;
  let flow = 0;
  let airy = true;
  let ax = 0;
  let ay = 0;
  const force = (px: number, py: number, pvx: number, pvy: number, m: number) => {
    const square = px * px + py * py;
    const r = Math.sqrt(square);
    const gravity = -EARTH.mu / (square * r);
    ax = gravity * px + thrustX / m;
    ay = gravity * py + thrustY / m;
    if (!airy) return;
    const wx = pvx + py * spin;
    const wy = pvy - px * spin;
    const speed = Math.sqrt(wx * wx + wy * wy);
    // Half the density times km/s times m² times 1000 is N for each km/s, per kg m/s², then km/s².
    const slow =
      (0.5 * airDensity(r - EARTH.radius) * speed * 1000 * dragAt(speed / SOUND) * dragArea) / m;
    ax -= slow * wx;
    ay -= slow * wy;
  };
  let dragArea = area;

  /** m/s that the stages from `from` on can still give. */
  const reserve = (from: number, startMass: number): number => {
    let m = startMass;
    let sum = 0;
    for (let i = from; i <= last; i++) {
      const one = stages[i];
      if (!one) break;
      const fuel = left[i] ?? 0;
      if (fuel > 0) sum += one.isp * STANDARD_GRAVITY * Math.log(m / (m - fuel));
      m -= fuel + one.dryMass;
    }
    return sum;
  };
  /** Seconds of burning until the speed around the Earth is right, over all stages that are left. */
  const timeToGo = (wanted: number, startMass: number): number => {
    let missing = wanted * 1000;
    let m = startMass;
    let sum = 0;
    for (let i = stage; i <= last; i++) {
      const one = stages[i];
      if (!one) break;
      const exhaust = one.isp * STANDARD_GRAVITY;
      const rate = flowOf(one) * (running[i] ?? 1) * (strength[i] ?? 1);
      const fuel = left[i] ?? 0;
      if (rate <= 0) break;
      const gives = exhaust * Math.log(m / (m - fuel));
      if (gives >= missing) return sum + (m * (1 - Math.exp(-missing / exhaust))) / rate;
      missing -= gives;
      sum += fuel / rate + GAP;
      m -= fuel + one.dryMass;
    }
    return sum;
  };
  const energy = () => (vx * vx + vy * vy) / 2 - EARTH.mu / Math.hypot(x, y);

  /** Lowest and highest point of the present path, km above the ground. */
  const path = () => {
    const r = Math.hypot(x, y);
    const e = energy();
    const turn = x * vy - y * vx;
    const size = -EARTH.mu / (2 * e);
    const round = Math.sqrt(Math.max(0, 1 + (2 * e * turn * turn) / EARTH.mu ** 2));
    const near = size * (1 - round) - EARTH.radius;
    return { r, size, round, perigee: near, apogee: size * (1 + round) - EARTH.radius };
  };

  /** m/s that are missing when the last propellant is gone, counted at the wanted height. */
  const shortBy = () => {
    const here = Math.sqrt(Math.max(0, 2 * (energy() + EARTH.mu / aimRadius)));
    const second = twice ? secondBurn() : 0;
    const now = path();
    // A path that dips into the air costs too, even with the right energy.
    const dip = Math.max(0, aimAltitude - 10 - Math.max(now.perigee, -1500));
    return Math.max(0, (aimSpeed - here) * 1000) + second + dip * 0.05;
  };
  const secondBurn = () => {
    const top = EARTH.radius + goal.apogee;
    const have = Math.sqrt(2 * (energyOf(aimAltitude, goal.apogee) + EARTH.mu / top));
    return (Math.sqrt(2 * (finalEnergy + EARTH.mu / top)) - have) * 1000;
  };

  const startCoast = () => {
    // The time to the highest point, from Kepler's equation.
    const { r, size, round } = path();
    const climbing = x * vx + y * vy >= 0;
    const around = Math.acos(clamp((1 - r / size) / Math.max(round, 1e-9), -1, 1));
    const mean = around - round * Math.sin(around);
    const rate = Math.sqrt(EARTH.mu / size ** 3);
    const wait = (climbing ? Math.PI - mean : Math.PI + mean) / rate;
    const half = timeToGo(secondBurn() / 2000, mass);
    phase = 'coast';
    phaseEnds = t + Math.max(0, wait - half);
  };

  const ignite = () => {
    phase = 'burn';
    started = t;
    phaseEnds = Infinity;
    event('ignition');
  };

  /** The burning stage has no propellant left. */
  const burntOut = () => {
    event('burnout');
    if (stage < last && !stuck) {
      phase = 'gap';
      separated = false;
      phaseEnds = t + GAP / 2;
      return;
    }
    if (goal.kind === 'orbit') margin = burn === 'first' ? -shortBy() : -missingAtTop();
    finishWithoutFuel();
  };
  const missingAtTop = () => {
    const r = Math.hypot(x, y);
    const wanted = Math.sqrt(2 * (finalEnergy + EARTH.mu / r));
    return Math.max(0, wanted - Math.hypot(vx, vy)) * 1000;
  };
  const finishWithoutFuel = () => {
    const { perigee, apogee } = path();
    if (perigee > LOWEST_ORBIT) {
      orbit = { perigee, apogee };
      end = 'wrong-orbit';
      phase = 'orbit';
      phaseEnds = t + 60;
    } else {
      phase = 'fall';
      phaseEnds = Infinity;
      if (!record && goal.kind === 'orbit') end = 'fell-back';
    }
  };
  /** The speed is right, so the engine stops. */
  const reached = () => {
    event('cutoff');
    if (burn === 'first') {
      const again = (stages[stage]?.restarts ?? 0) > 0;
      if (!again) left[stage] = 0;
      const ready = reserve(stage, mass);
      const { perigee, apogee } = path();
      const off = Math.max(0, Math.abs(perigee - aimAltitude) - 5) * 4;
      margin = ready - (twice ? secondBurn() : 0) - off;
      if (twice && perigee > LOWEST_ORBIT) {
        if (!record) {
          end = margin >= 0 ? 'orbit' : 'wrong-orbit';
          orbit = { perigee, apogee };
          return;
        }
        burn = 'second';
        if (again || stage === last) startCoast();
        else {
          // This stage has done its work. The next one does the rest, up at the highest point.
          startCoast();
          mass -= stages[stage]?.dryMass ?? 0;
          stage += 1;
          event('separation');
        }
        return;
      }
    }
    const { perigee, apogee } = path();
    if (perigee < LOWEST_ORBIT) {
      if (burn === 'first') margin = Math.min(margin, perigee - LOWEST_ORBIT);
      phase = 'fall';
      if (!record) end = 'fell-back';
      return;
    }
    orbit = { perigee, apogee };
    const low = Math.abs(perigee - goal.perigee) < 25;
    const high = Math.abs(apogee - goal.apogee) < 25 + 0.03 * goal.apogee;
    end = low && high ? 'orbit' : 'wrong-orbit';
    phase = 'orbit';
    phaseEnds = t + 60;
  };

  // Is it strong enough to leave at all?
  const first = stages[0];
  if (!first) throw new Error('A rocket needs a stage.');
  const lift =
    first.engines * first.seaThrust +
    (withBoosters && boosters ? boosters.count * boosters.seaThrust : 0);
  if (lift < LEAST_LIFT * mass * STANDARD_GRAVITY) {
    if (record)
      for (const at of [0, 8])
        samples.push({
          t: at,
          x,
          y,
          vx,
          vy,
          nose,
          mass,
          throttle: 1,
          phase: 'pad',
          stage,
          boosters: withBoosters,
          fairing: withFairing,
          pressure: 0,
        });
    return {
      end: 'no-liftoff',
      samples,
      events,
      orbit,
      highest: 0,
      strongestAir: { pressure: 0, t: 0, altitude: 0 },
      strongestPush: 1,
      margin: -reserve(0, mass) - 9000,
      delivered: false,
      failures: [],
      time: 8,
    };
  }
  event('lift-off');
  phase = 'burn';

  while (t < LONGEST) {
    const r = Math.hypot(x, y);
    const altitude = r - EARTH.radius;
    const upX = x / r;
    const upY = y / r;
    const up = Math.atan2(y, x);
    const airX = vx + y * spin;
    const airY = vy - x * spin;
    const speed = Math.hypot(airX, airY);
    const density = altitude < NO_AIR ? airDensity(altitude) : 0;
    const pressure = 500 * density * speed * speed;
    const climbs = vx * upX + vy * upY;
    const around = vy * upX - vx * upY;
    if (altitude > highest) highest = altitude;
    if (phase === 'burn' && burn === 'first' && pressure > peak) {
      peak = pressure;
      peakTime = t;
      peakAltitude = altitude;
    }

    // The end of a flight.
    if (altitude < 0 && t > 5) {
      event('impact');
      end ??= 'fell-back';
      break;
    }
    if (phase === 'fall' && altitude < 75 && speed > 3.2 && climbs < 0) {
      event('burns-up');
      end ??= 'fell-back';
      break;
    }
    if (!topSeen && climbs < 0 && t > 5 && (phase === 'fall' || phase === 'gap')) {
      topSeen = true;
      event('highest');
      if (goal.kind === 'height') {
        end ??= 'height';
        margin = highest;
        if (!record) break;
      }
    }
    if (pressure > body.strongestAir && phase !== 'fall') {
      event('failure');
      end = 'broke-up';
      break;
    }

    // Planned things that happen now.
    if (t >= phaseEnds - 1e-9) {
      if (phase === 'gap' && !separated) {
        const next = open.findIndex((one) => one.kind === 'stuck-joint' && one.stage === stage);
        if (next >= 0) {
          // The next engine cannot start while the old stage hangs in front of it.
          happened.push(...open.splice(next, 1));
          event('failure');
          stuck = true;
          if (goal.kind === 'orbit') margin = -shortBy();
          finishWithoutFuel();
          delivered = false;
        } else {
          mass -= stages[stage]?.dryMass ?? 0;
          stage += 1;
          separated = true;
          event('separation');
          phaseEnds = t + GAP / 2;
        }
      } else if (phase === 'gap') ignite();
      else if (phase === 'coast') {
        if ((stages[stage]?.restarts ?? 0) > 0 || (left[stage] ?? 0) > 0) ignite();
        else burntOut();
      } else if (phase === 'orbit') break;
    }
    if (end !== null && !record) break;
    if (withFairing && altitude > FAIRING_HEIGHT && pressure < 0.01 && phase !== 'fall') {
      const jammed = open.findIndex((one) => one.kind === 'stuck-fairing');
      if (jammed >= 0) {
        happened.push(...open.splice(jammed, 1));
        event('failure');
        delivered = false;
      } else {
        mass -= body.fairing;
        event('fairing-away');
      }
      withFairing = false;
    }

    // Failures that are due.
    let nextFailure = Infinity;
    if (phase === 'burn')
      for (let i = 0; i < open.length; i++) {
        const one = open[i];
        if (!one || one.stage !== stage) continue;
        if (one.kind === 'stuck-joint' || one.kind === 'stuck-fairing') continue;
        if (one.kind === 'booster-explosion' && !withBoosters) continue;
        const due = started + one.after;
        if (due > t + 1e-9) {
          nextFailure = Math.min(nextFailure, due);
          continue;
        }
        open.splice(i--, 1);
        happened.push(one);
        event('failure');
        if (one.kind === 'explosion' || one.kind === 'booster-explosion') end = 'exploded';
        else if (one.kind === 'engine-stop')
          running = running.map((n, at) => (at === stage ? Math.max(0, n - 1) : n));
        else if (one.kind === 'weak-engine') {
          const n = running[stage] ?? 1;
          strength[stage] = (strength[stage] ?? 1) * (1 - 0.3 / Math.max(1, n));
        } else if (one.kind === 'leak') leaking = (left[stage] ?? 0) * 0.0022;
        else if (one.kind === 'loose-fin') fins *= 0.25;
        else if (one.kind === 'drift') {
          const wrong = aimSpeed - DRIFT / 1000;
          aimEnergy = (wrong * wrong) / 2 - EARTH.mu / aimRadius;
        }
      }
    if (end === 'exploded') break;

    // Thrust.
    const now = stages[stage];
    if (!now) break;
    const thin = density / AIR_AT_SEA;
    let throttle = 0;
    let core = 0;
    let side = 0;
    flow = 0;
    if (phase === 'burn') {
      const count = running[stage] ?? 0;
      if (count === 0) {
        left[stage] = 0;
        burntOut();
        if (end !== null && !record) break;
        continue;
      }
      core = count * (strength[stage] ?? 1) * (now.thrust - (now.thrust - now.seaThrust) * thin);
      if (withBoosters && boosters)
        side = boosters.count * (boosters.thrust - (boosters.thrust - boosters.seaThrust) * thin);
      throttle = 1;
      if (now.leastThrottle < 1) {
        const most = body.strongestPush * STANDARD_GRAVITY * mass;
        throttle = Math.min(1, (most - side) / core);
        const strain = pressure / body.strongestAir;
        if (strain > 0.7) throttle = Math.min(throttle, 1 - ((strain - 0.7) / 0.2) * 0.6);
        throttle = Math.max(now.leastThrottle, throttle);
      }
      core *= throttle;
      flow = count * (strength[stage] ?? 1) * flowOf(now) * throttle;
      push = Math.max(push, (core + side) / mass / STANDARD_GRAVITY);
    }

    // Steering.
    const ahead = speed > 0.001 ? Math.atan2(airY, airX) : up;
    const dt = pressure > 0.05 || altitude < 60 ? 0.5 : 1;
    if (goal.kind === 'height') {
      // Fins turn it into the wind of its own speed. Above the air nothing turns it any more.
      if (speed < 0.03) nose = up + lean;
      else if (density > 1e-5) nose = ahead;
    } else if (phase === 'burn' && burn === 'second') nose = Math.atan2(vy, vx);
    else if (stage === 0 && !(altitude > 55 && pressure < 1)) {
      if (turning < 0 && speed > TURN_SPEED) turning = t;
      const since = turning < 0 ? 0 : (t - turning) / TURN_TIME;
      if (since < 1) nose = up + lean * smooth(since);
      else nose = ahead;
    } else if (phase === 'burn' || phase === 'gap') {
      const wanted = aimSpeed - around;
      const time = Math.max(4, timeToGo(Math.max(0, wanted), mass));
      if (wanted > 0.02) {
        const rise = (6 * (aimRadius - r)) / (time * time) - (4 * climbs) / time;
        const weight = EARTH.mu / (r * r) - (around * around) / r;
        const has = (core || now.thrust * (running[stage] ?? 1)) / mass / 1000;
        const pitch = Math.asin(clamp((rise + weight) / has, -0.5, 0.94));
        const aim = up + Math.PI / 2 - pitch;
        nose += clamp(aim - nose, -TURN_RATE * dt, TURN_RATE * dt);
      }
    }

    // Does it stay upright? The air pushes at the nose and at the fins, the engine at the tail.
    let direction = nose;
    if (stage === 0 && phase === 'burn' && speed > 0.015 && pressure > 0) {
      let below = 0;
      let moment = (body.payload + (withFairing ? body.fairing : 0)) * (body.length - body.width);
      for (let i = 0; i <= last; i++) {
        const one = stages[i];
        if (!one) continue;
        moment += (one.dryMass + (left[i] ?? 0)) * (below + one.length / 2);
        below += one.length;
      }
      if (withBoosters && boosters)
        moment +=
          boosters.count * (boosters.dryMass + boosterLeft) * (stages[0]?.length ?? 0) * 0.4;
      const middle = moment / mass;
      const nosePush = 2 * area * (body.length - 0.7 * body.width - middle);
      const finPush = 1.5 * fins * (middle - 0.4 * body.width);
      // N m for each rad between the nose and the path.
      const upsets = pressure * 1000 * (nosePush - finPush);
      const holds = now.steers ? 0.7 * core * SWING * middle : 0;
      if (upsets * (GUST / speed + 0.02) > holds) {
        const inertia = (mass * body.length ** 2) / 12;
        const rate = Math.sqrt(upsets / inertia);
        const grown = tip * Math.cosh(rate * dt) + (tipRate / rate) * Math.sinh(rate * dt);
        tipRate = tip * rate * Math.sinh(rate * dt) + tipRate * Math.cosh(rate * dt);
        tip = grown;
        direction = nose + tip;
        if (tip > 0.6) {
          event('failure');
          end = 'tipped-over';
          nose = direction;
          break;
        }
      } else {
        tip = 0.004;
        tipRate = 0;
      }
    }

    // How long this step lasts.
    let h = dt;
    if (phase === 'burn') {
      if (flow + leaking > 0) h = Math.min(h, (left[stage] ?? 0) / (flow + leaking));
      if (withBoosters && boosters) h = Math.min(h, boosterLeft / flowOf(boosters));
      h = Math.min(h, nextFailure - t);
    } else if (phase === 'coast') h = 10;
    else if (phase === 'fall' && altitude > 130) h = 4;
    if (phaseEnds < Infinity) h = Math.min(h, phaseEnds - t);
    h = Math.max(h, 1e-6);

    const note = (fraction: number) => {
      if (record)
        samples.push({
          t,
          x,
          y,
          vx,
          vy,
          nose: direction,
          mass,
          throttle: fraction,
          phase,
          stage,
          boosters: withBoosters,
          fairing: withFairing,
          pressure,
        });
    };
    note(throttle);

    // One step with the classic Runge-Kutta method.
    const wide = withBoosters && boosters ? 1 + 0.25 * boosters.count : 1;
    dragArea = area * (stage === 0 ? wide : 1) + 0.03 * fins;
    airy = altitude < NO_AIR;
    const total = (core + side) / 1000;
    thrustX = total * Math.cos(direction);
    thrustY = total * Math.sin(direction);
    const sideFlow =
      withBoosters && boosters && phase === 'burn' ? boosters.count * flowOf(boosters) : 0;
    const loses = flow + sideFlow + (phase === 'burn' ? leaking : 0);
    const [x0, y0, vx0, vy0, m0] = [x, y, vx, vy, mass];
    const go = (step: number) => {
      const halfway = step / 2;
      const mHalf = m0 - loses * halfway;
      force(x0, y0, vx0, vy0, m0);
      const a1x = ax;
      const a1y = ay;
      const v2x = vx0 + a1x * halfway;
      const v2y = vy0 + a1y * halfway;
      force(x0 + vx0 * halfway, y0 + vy0 * halfway, v2x, v2y, mHalf);
      const a2x = ax;
      const a2y = ay;
      const v3x = vx0 + a2x * halfway;
      const v3y = vy0 + a2y * halfway;
      force(x0 + v2x * halfway, y0 + v2y * halfway, v3x, v3y, mHalf);
      const a3x = ax;
      const a3y = ay;
      const v4x = vx0 + a3x * step;
      const v4y = vy0 + a3y * step;
      force(x0 + v3x * step, y0 + v3y * step, v4x, v4y, m0 - loses * step);
      x = x0 + (step / 6) * (vx0 + 2 * v2x + 2 * v3x + v4x);
      y = y0 + (step / 6) * (vy0 + 2 * v2y + 2 * v3y + v4y);
      vx = vx0 + (step / 6) * (a1x + 2 * a2x + 2 * a3x + ax);
      vy = vy0 + (step / 6) * (a1y + 2 * a2y + 2 * a3y + ay);
    };
    go(h);
    let done = false;
    if (phase === 'burn' && goal.kind === 'orbit') {
      // An orbit's size is set by its energy alone, so the engine stops when that is right.
      const wanted = burn === 'first' ? aimEnergy : finalEnergy;
      const after = energy();
      if (after >= wanted) {
        const before = (vx0 * vx0 + vy0 * vy0) / 2 - EARTH.mu / Math.hypot(x0, y0);
        h *= clamp((wanted - before) / (after - before), 0, 1);
        go(h);
        done = true;
      }
    }
    t += h;
    mass = m0 - loses * h;
    if (phase === 'burn') {
      left[stage] = Math.max(0, (left[stage] ?? 0) - (flow + leaking) * h);
      if (withBoosters && boosters) {
        boosterLeft -= flowOf(boosters) * h;
        if (boosterLeft < 1e-6) {
          withBoosters = false;
          mass -= boosters.count * boosters.dryMass;
          event('boosters-away');
        }
      }
      if (done) reached();
      else if ((left[stage] ?? 0) < 1e-6) burntOut();
    }
  }

  if (end === 'broke-up' || end === 'tipped-over' || end === 'exploded')
    // The search prefers whatever came furthest.
    margin = goal.kind === 'orbit' ? -20000 + t : 0;
  const r = Math.hypot(x, y);
  if (record) {
    const pressure = r - EARTH.radius < NO_AIR ? airPressure(x, y, vx, vy, spin) : 0;
    samples.push({
      t,
      x,
      y,
      vx,
      vy,
      nose,
      mass,
      throttle: 0,
      phase,
      stage,
      boosters: withBoosters,
      fairing: withFairing,
      pressure,
    });
    if (peak > 0) events.push({ t: peakTime, kind: 'strongest-air', stage: 0 });
    event('end');
    events.sort((a, b) => a.t - b.t);
  }
  const finished = end ?? 'fell-back';
  return {
    end: finished,
    samples,
    events,
    orbit,
    highest,
    strongestAir: { pressure: peak, t: peakTime, altitude: peakAltitude },
    strongestPush: push,
    margin,
    delivered: delivered && (finished === 'orbit' || finished === 'height'),
    failures: happened,
    time: t,
  };
}

function airPressure(x: number, y: number, vx: number, vy: number, spin: number): number {
  const speed = Math.hypot(vx + y * spin, vy - x * spin);
  return 500 * airDensity(Math.hypot(x, y) - EARTH.radius) * speed * speed;
}

/** Leans that rockets of this size use, rad. */
const LEANS = [0.015, 0.8] as const;
const GOLD = (Math.sqrt(5) - 1) / 2;

/**
 * Finds the first lean with which the most propellant is left. Too little, and the engines carry
 * their own weight for too long; too much, and the rocket falls back into the air.
 * `near` is a good lean for a similar rocket, which makes the search much shorter.
 */
export function planLean(
  body: RocketBody,
  goal: RocketGoal,
  near?: number,
): { readonly lean: number; readonly flight: RocketFlight } {
  if (goal.kind === 'height') return { lean: RAIL_LEAN, flight: flyRocket(body, goal, RAIL_LEAN) };
  const tried = new Map<number, RocketFlight>();
  const go = (lean: number): number => {
    const known = tried.get(lean);
    if (known) return known.margin;
    const flight = flyRocket(body, goal, lean);
    tried.set(lean, flight);
    return flight.margin;
  };
  let low: number = LEANS[0];
  let high: number = LEANS[1];
  if (near !== undefined) [low, high] = [near / 1.35, near * 1.35];
  else {
    // A rough look first, because there can be flat places far from the best lean.
    const rough = [0.02, 0.05, 0.1, 0.17, 0.27, 0.4, 0.6];
    let best = 0;
    for (let i = 1; i < rough.length; i++) if (go(rough[i] ?? 0) > go(rough[best] ?? 0)) best = i;
    low = rough[best - 1] ?? LEANS[0];
    high = rough[best + 1] ?? LEANS[1];
  }
  let a = high - GOLD * (high - low);
  let b = low + GOLD * (high - low);
  for (let i = 0; i < (near === undefined ? 6 : 4); i++) {
    if (go(a) > go(b)) {
      high = b;
      b = a;
      a = high - GOLD * (high - low);
    } else {
      low = a;
      a = b;
      b = low + GOLD * (high - low);
    }
  }
  let found: [number, RocketFlight] | null = null;
  for (const one of tried) if (!found || one[1].margin > found[1].margin) found = one;
  if (!found) throw new Error('No lean was tried.');
  return { lean: found[0], flight: found[1] };
}

/**
 * The heaviest payload that still reaches the goal, kg, or 0 if not even a light one does.
 * Each try flies the whole climb, so the answer holds for the flight that follows.
 */
export function mostPayload(body: RocketBody, goal: RocketGoal): number {
  const dry = body.stages.at(-1)?.dryMass ?? 0;
  let lean: number | undefined;
  const marginAt = (payload: number): number => {
    const found = planLean({ ...body, payload }, goal, lean);
    if (found.flight.margin > -4000) lean = found.lean;
    return found.flight.margin;
  };
  let light = Math.max(1, 0.004 * dry);
  let lightMargin = marginAt(light);
  if (lightMargin < 0) return 0;
  let heavy = light;
  let heavyMargin = lightMargin;
  // Up until it no longer works.
  for (let i = 0; i < 24 && heavyMargin >= 0; i++) {
    light = heavy;
    lightMargin = heavyMargin;
    heavy = heavy * 2 + 0.1 * dry;
    heavyMargin = marginAt(heavy);
  }
  for (let i = 0; i < 9 && heavy - light > 0.006 * heavy; i++) {
    // Half of the way by the straight line between both, half by plain halving.
    const share = clamp(lightMargin / (lightMargin - Math.max(heavyMargin, -3000)), 0.1, 0.9);
    const middle = light + share * (heavy - light);
    const m = marginAt(middle);
    if (m >= 0) [light, lightMargin] = [middle, m];
    else [heavy, heavyMargin] = [middle, m];
  }
  return light;
}

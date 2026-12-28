import { EARTH, STANDARD_GRAVITY } from '../data/bodies.ts';

/**
 * The way home from an orbit: the engine burn that leaves it, the fall, the heat and the push of the
 * air, and the parachute. The same capsule, burn and wind always give the same flight. It knows
 * nothing about players: whether a flight ends well is decided from its numbers.
 *
 * As in rocketAscent.ts all motion is in one plane, seen from space, and the air turns with the
 * Earth. Kilometres, kilograms and seconds; thrust in N, heat in W/m², push in g.
 */
export interface Capsule {
  /** kg, without the service part. */
  readonly mass: number;
  /** m, at the shield. */
  readonly width: number;
  /** How badly it slips through the air, as a number. A blunt one has about 1.3. */
  readonly drag: number;
  /** Lift as a share of the drag. 0 for a ball, 0.2 to 0.3 for a capsule that flies tilted. */
  readonly lift: number;
  /** How round the shield is, m. A flatter one stays cooler. */
  readonly round: number;
  readonly shield: {
    /** mm */
    readonly depth: number;
    /** J that carry away one cubic metre of it. */
    readonly takes: number;
    /** W/m² above which the charred layer is torn off faster than it burns. */
    readonly strongest: number;
  };
  /** m² of cloth, and the height at which it opens, km. */
  readonly parachute: number;
  readonly spare: number;
  readonly opens: number;
  /** People on board, and the push that whoever sits inside can take, g. */
  readonly crew: number;
  readonly strongestPush: number;
}

/** The part with the engine. It is thrown off after the burn. */
export interface ServicePart {
  readonly mass: number;
  /** N */
  readonly thrust: number;
}

export type HomePhase = 'orbit' | 'burn' | 'coast' | 'air' | 'fall' | 'chute' | 'down';

export interface HomeSample {
  readonly t: number;
  /** km */
  readonly altitude: number;
  /** The angle travelled over the turning ground since the start of the burn, rad. */
  readonly downrange: number;
  /** Against the air, km/s. */
  readonly speed: number;
  /** How far it moves below level, rad. */
  readonly dive: number;
  /** g */
  readonly push: number;
  /** W/m² at the middle of the shield. */
  readonly heat: number;
  /** Share of the shield that is gone. At 1 there is a hole. */
  readonly worn: number;
  /** Share of the cloth that is open, 0 to 1. */
  readonly cloth: number;
  readonly phase: HomePhase;
}

export type HomeEventKind =
  | 'burn'
  | 'cutoff'
  /** 120 km: from here on the air counts. */
  | 'air'
  /** It has left the air again. */
  | 'out'
  | 'hottest'
  | 'hardest'
  | 'hole'
  | 'parachute'
  | 'cut'
  | 'spare'
  | 'down'
  | 'lost';
export interface HomeEvent {
  readonly t: number;
  readonly kind: HomeEventKind;
}

export interface HomeFlight {
  readonly samples: readonly HomeSample[];
  readonly events: readonly HomeEvent[];
  /** `burnt` never reaches the ground, and `adrift` stays in orbit for longer than its batteries. */
  readonly end: 'down' | 'burnt' | 'adrift';
  /** Below level at 120 km, degrees. Of the last time, if it went around again. */
  readonly angle: number;
  /** g, before the parachute opens. */
  readonly strongestPush: number;
  /** W/m², and J/m² altogether. */
  readonly strongestHeat: number;
  readonly heat: number;
  /** Share of the shield that is gone. */
  readonly worn: number;
  /** How often it came back out of the air. */
  readonly rounds: number;
  /** m/s straight down at the ground. The wind comes on top. */
  readonly touchdown: number;
  /** The angle over the turning ground from the start of the burn to the end, rad. */
  readonly downrange: number;
  readonly time: number;
}

/** Height that counts as the edge of the air on the way down, km. */
export const AIR_EDGE = 120;
/** One turn of the Earth against the stars, s. */
const DAY = 86164.1;
/** Sutton and Graves: heat at the middle of a round nose in the air of the Earth. */
const HEATING = 1.7415e-4;
/** What a glowing shield sends back into space, W/m²K⁴, and how hot its surface gets at most, K. */
const GLOWING = 0.85 * 5.67e-8;
const CHARRED = 1300;
/** Above what the char can take, each tenth more heat makes it go this much faster. */
const TORN = 14;
/** Drag of a parachute. */
const CLOTH = 1.5;
/** Seconds in which a healthy parachute fills. It is held together at first, or it would tear. */
const FILLS = 7;
/** Share of the cloth that catches air while a line holds it together. */
export const HELD = 0.075;
/** Seconds between cutting one parachute loose and the next one coming out. */
const NEXT = 2;
/** With a hole this much larger than the shield, the capsule falls apart. */
const APART = 1.2;
/** The batteries last for so long, s. */
const LONGEST = 5 * 3600;

/** Air density in layers, kg/m³ (Vallado, after the U.S. Standard Atmosphere of 1976). */
const LAYERS: readonly (readonly [from: number, density: number, height: number])[] = [
  [0, 1.225, 8.44],
  [10, 0.4135, 7.0],
  [15, 0.1948, 6.4],
  [25, 4.008e-2, 6.45],
  [30, 1.841e-2, 6.52],
  [40, 3.996e-3, 7.361],
  [50, 1.027e-3, 8.342],
  [60, 3.097e-4, 7.583],
  [70, 8.283e-5, 6.661],
  [80, 1.846e-5, 5.927],
  [90, 3.416e-6, 5.533],
  [100, 5.606e-7, 5.703],
  [110, 9.708e-8, 6.782],
  [120, 2.222e-8, 9.973],
  [130, 8.152e-9, 13.243],
  [140, 3.831e-9, 16.322],
  [150, 2.076e-9, 21.652],
  [180, 5.194e-10, 27.974],
  [200, 2.541e-10, 37.105],
];

/** Much thinner high up than one single curve would say, and that decides where a capsule glows. */
export function airAt(altitude: number): number {
  const h = Math.max(0, altitude);
  let [from, density, height] = LAYERS[0] ?? [0, 1.225, 8.44];
  for (const layer of LAYERS) {
    if (h < layer[0]) break;
    [from, density, height] = layer;
  }
  return density * Math.exp(-(h - from) / height);
}

export interface WayDown {
  /** Slower by this much, m/s, and against the direction of flight. */
  readonly burn: number;
  /** Share of the burn that the engine really gives. */
  readonly strength?: number;
  readonly service?: ServicePart;
  /** Share of the depth that the shield really has. */
  readonly shield?: number;
  /** m/s of wind near the ground, along the path. */
  readonly wind?: number;
  /** A line holds the cloth together for this long, s. Infinity: it never opens. */
  readonly held?: number;
  /** Cut it loose this long after it came out, s, and use the spare one. */
  readonly cut?: number | null;
  readonly record?: boolean;
}

export interface HomeOrbit {
  /** km, a round orbit. */
  readonly altitude: number;
  readonly latitude: number;
}

/** From a round orbit back to the ground. */
export function comeHome(capsule: Capsule, orbit: HomeOrbit, way: WayDown): HomeFlight {
  const speed = Math.sqrt(EARTH.mu / (EARTH.radius + orbit.altitude));
  return fall(capsule, orbit.latitude, { altitude: orbit.altitude, speed, angle: 0 }, way);
}

/**
 * Straight into the air at a speed (km/s, seen from space) and an angle below level (degrees). For a
 * capsule that comes from far away, and for comparing with real ones.
 */
export function enterAir(
  capsule: Capsule,
  { speed, angle, latitude = 90 }: { speed: number; angle: number; latitude?: number },
  way: Partial<WayDown> = {},
): HomeFlight {
  const start = { altitude: AIR_EDGE, speed, angle: (angle * Math.PI) / 180 };
  return fall(capsule, latitude, start, { burn: 0, ...way });
}

function fall(
  capsule: Capsule,
  latitude: number,
  start: { readonly altitude: number; readonly speed: number; readonly angle: number },
  way: WayDown,
): HomeFlight {
  const { burn, strength = 1, service, shield = 1, wind = 0, held = 0, cut = null } = way;
  const { record = false } = way;
  const spin = ((2 * Math.PI) / DAY) * Math.cos((latitude * Math.PI) / 180);
  const area = (Math.PI / 4) * capsule.width ** 2;

  let x = EARTH.radius + start.altitude;
  let y = 0;
  let vx = -start.speed * Math.sin(start.angle);
  let vy = start.speed * Math.cos(start.angle);
  let t = 0;
  let mass = capsule.mass + (service?.mass ?? 0);
  // Without an engine of its own the burn is one short kick.
  const slows = burn > 0 ? (service?.thrust ?? mass * 5) / mass / 1000 : 0;
  const burns = slows > 0 ? (burn * strength) / 1000 / slows : 0;
  let phase: HomePhase = burns > 0 ? 'burn' : start.altitude > AIR_EDGE ? 'orbit' : 'air';

  /** The angle around the Earth, counted through more than one round. */
  let turn = 0;
  let cloth = 0;
  let sheet = 0;
  let out = -1;
  let spareAt = Infinity;
  let worn = 0;
  let heat = 0;
  let heatNow = 0;
  let pushNow = 0;
  let strongestHeat = 0;
  let strongestPush = 0;
  let hottest = 0;
  let hardest = 0;
  let angle = phase === 'air' ? (start.angle * 180) / Math.PI : 0;
  let rounds = 0;
  let end = null as HomeFlight['end'] | null;
  let speed = 0;
  let dive = 0;
  const samples: HomeSample[] = [];
  const events: HomeEvent[] = [];
  const event = (kind: HomeEventKind, at = t) => {
    if (record) events.push({ t: at, kind });
  };

  let ax = 0;
  let ay = 0;
  let braking = 0;
  let lifting = 0;
  /** Wind blows only low down, where the parachute is. */
  let breeze = 0;
  const force = (px: number, py: number, pvx: number, pvy: number) => {
    const square = px * px + py * py;
    const r = Math.sqrt(square);
    const gravity = -EARTH.mu / (square * r);
    ax = gravity * px;
    ay = gravity * py;
    if (phase === 'burn') {
      const v = Math.sqrt(pvx * pvx + pvy * pvy);
      ax -= (slows * pvx) / v;
      ay -= (slows * pvy) / v;
    }
    const high = r - EARTH.radius;
    if (high > 200) return;
    const wx = pvx + py * spin + (breeze * py) / r;
    const wy = pvy - px * spin - (breeze * px) / r;
    const v = Math.sqrt(wx * wx + wy * wy);
    // Half the density times km/s times m² times 1000, per kg: 1/s.
    const air = (0.5 * airAt(high) * v * 1000) / mass;
    ax -= air * braking * wx;
    ay -= air * braking * wy;
    // Lift stands square to the path. Above the level path it points up.
    ax += air * lifting * wy;
    ay -= air * lifting * wx;
  };

  const look = () => {
    const r = Math.hypot(x, y);
    const wx = vx + y * spin;
    const wy = vy - x * spin;
    speed = Math.hypot(wx, wy);
    const up = (wx * x + wy * y) / r;
    dive = speed > 0 ? -Math.asin(Math.max(-1, Math.min(1, up / speed))) : 0;
    return r - EARTH.radius;
  };
  let altitude = look();
  let lastSample = -Infinity;
  const keep = (always = false) => {
    if (!record) return;
    const every = phase === 'air' || phase === 'chute' ? 0.5 : phase === 'fall' ? 1 : 10;
    if (!always && t - lastSample < every) return;
    lastSample = t;
    samples.push({
      t,
      altitude,
      downrange: turn - spin * t,
      speed,
      dive,
      push: pushNow,
      heat: heatNow,
      worn,
      cloth,
      phase,
    });
  };
  if (phase === 'burn') event('burn');
  if (phase === 'air') event('air');
  keep(true);

  while (end === null) {
    // Lift holds it up on the way down, and lets it sink when it would climb out again.
    braking = capsule.drag * area + CLOTH * cloth * sheet;
    lifting =
      phase === 'air' && capsule.lift > 0
        ? capsule.drag * area * capsule.lift * Math.max(-1, Math.min(1, dive * 60))
        : 0;
    breeze = altitude < 12 ? wind / 1000 : 0;
    let dt =
      phase === 'chute'
        ? cloth < 0.99
          ? 0.05
          : 0.25
        : phase === 'fall' || phase === 'air'
          ? 0.2
          : 4;
    if (phase === 'burn') dt = Math.min(1, Math.max(1e-6, burns - t));

    // Runge and Kutta, fourth order.
    force(x, y, vx, vy);
    const [a1, b1] = [ax, ay];
    const h = dt / 2;
    const [vx2, vy2] = [vx + a1 * h, vy + b1 * h];
    force(x + vx * h, y + vy * h, vx2, vy2);
    const [a2, b2] = [ax, ay];
    const [vx3, vy3] = [vx + a2 * h, vy + b2 * h];
    force(x + vx2 * h, y + vy2 * h, vx3, vy3);
    const [a3, b3] = [ax, ay];
    const [vx4, vy4] = [vx + a3 * dt, vy + b3 * dt];
    force(x + vx3 * dt, y + vy3 * dt, vx4, vy4);
    const [px, py] = [x, y];
    x += (dt / 6) * (vx + 2 * vx2 + 2 * vx3 + vx4);
    y += (dt / 6) * (vy + 2 * vy2 + 2 * vy3 + vy4);
    vx += (dt / 6) * (a1 + 2 * a2 + 2 * a3 + ax);
    vy += (dt / 6) * (b1 + 2 * b2 + 2 * b3 + ay);
    t += dt;
    turn += Math.atan2(px * y - py * x, px * x + py * y);
    const before = altitude;
    altitude = look();

    const air = airAt(altitude);
    // What whoever sits inside feels: every force but gravity.
    const pressure = (0.5 * air * speed * speed * 1e6) / mass;
    pushNow =
      phase === 'burn'
        ? (slows * 1000) / STANDARD_GRAVITY
        : (pressure * Math.hypot(braking, lifting)) / STANDARD_GRAVITY;
    heatNow = HEATING * Math.sqrt(air / capsule.round) * (speed * 1000) ** 3;

    if (phase === 'burn' && t >= burns - 1e-6) {
      event('cutoff');
      phase = 'coast';
      mass = capsule.mass;
      keep(true);
      // From here on nothing pushes any more.
      pushNow = 0;
      keep(true);
    }
    if ((phase === 'coast' || phase === 'orbit') && altitude < AIR_EDGE) {
      phase = 'air';
      angle = (dive * 180) / Math.PI;
      event('air');
      keep(true);
    }
    if (phase === 'air') {
      heat += heatNow * dt;
      if (heatNow > strongestHeat) [strongestHeat, hottest] = [heatNow, t];
      if (pushNow > strongestPush) [strongestPush, hardest] = [pushNow, t];
      // The surface glows and sends heat away. The rest eats into the shield.
      const eats = Math.max(0, heatNow - GLOWING * CHARRED ** 4);
      const torn = 1 + TORN * Math.max(0, heatNow / capsule.shield.strongest - 1);
      const was = worn;
      worn += (eats * torn * dt) / capsule.shield.takes / ((capsule.shield.depth * shield) / 1000);
      if (was < 1 && worn >= 1) event('hole');
      if (worn >= APART) {
        event('lost');
        end = 'burnt';
      }
      if (altitude > AIR_EDGE && before <= AIR_EDGE) {
        rounds++;
        event('out');
        phase = 'orbit';
        keep(true);
      }
      if (speed < 0.35) phase = 'fall';
    }
    if ((phase === 'fall' || phase === 'air') && altitude < capsule.opens) {
      phase = 'chute';
      out = t;
      sheet = capsule.parachute;
      event('parachute');
      keep(true);
    }
    if (phase === 'chute') {
      const since = t - out;
      if (cut !== null && spareAt === Infinity && since >= cut) {
        event('cut');
        spareAt = t + NEXT;
        cloth = 0;
      } else if (t < spareAt && spareAt < Infinity) cloth = 0;
      else if (spareAt < Infinity) {
        if (sheet !== capsule.spare) {
          sheet = capsule.spare;
          event('spare');
        }
        cloth = filled((t - spareAt) / FILLS);
      } else cloth = Math.max(since < held ? HELD * Math.min(1, since) : 0, opened(since, held));
    }
    if (altitude <= 0) {
      altitude = 0;
      phase = 'down';
      event('down');
      end = 'down';
    } else if (t > LONGEST) end = 'adrift';
    keep(end !== null);
  }
  if (record) {
    event('hottest', hottest);
    event('hardest', hardest);
    events.sort((a, b) => a.t - b.t);
  }
  return {
    samples,
    events,
    end,
    angle,
    strongestPush,
    strongestHeat,
    heat,
    worn,
    rounds,
    touchdown: end === 'down' ? speed * 1000 * Math.sin(dive) : 0,
    downrange: turn - spin * t,
    time: t,
  };
}

const filled = (s: number): number => {
  const x = Math.min(1, Math.max(0, s));
  return 0.02 + 0.98 * x * x * x;
};
/** A held parachute opens from the share it already has. */
const opened = (since: number, held: number): number =>
  since < held
    ? 0
    : held > 0
      ? Math.max(HELD, filled((since - held) / FILLS))
      : filled(since / FILLS);

/** The state at any moment, between two samples. */
export function homeAt(flight: HomeFlight, t: number): HomeSample {
  const { samples } = flight;
  const last = samples.at(-1);
  const first = samples[0];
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
    t,
    altitude: mix(a.altitude, b.altitude),
    downrange: mix(a.downrange, b.downrange),
    speed: mix(a.speed, b.speed),
    dive: mix(a.dive, b.dive),
    push: mix(a.push, b.push),
    heat: mix(a.heat, b.heat),
    worn: mix(a.worn, b.worn),
    cloth: mix(a.cloth, b.cloth),
    phase: a.phase,
  };
}

/** Seconds of the flight at which something happens, or Infinity. */
export const homeTime = (flight: HomeFlight, kind: HomeEventKind): number =>
  flight.events.find((one) => one.kind === kind)?.t ?? Infinity;

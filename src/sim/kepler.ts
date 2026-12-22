import type { Vectors } from './state.ts';

/**
 * Coasting under the pull of one body, solved exactly (two-body motion).
 *
 * One set of formulas covers ellipses, near-parabolas and hyperbolas. They use the
 * "universal anomaly" chi instead of an angle, and alpha = 1 / semi-major axis:
 * positive for closed orbits, negative for escape paths.
 */

const MAX_ITERATIONS = 100;

/** The universal functions U1, U2 and U3 of chi. */
function universal(alpha: number, chi: number): { u1: number; u2: number; u3: number } {
  const z = alpha * chi * chi;
  let c2: number;
  let c3: number;
  if (Math.abs(z) < 0.1) {
    // Series, because the closed forms lose precision near a parabola.
    c2 = 0;
    c3 = 0;
    let term2 = 1 / 2;
    let term3 = 1 / 6;
    for (let k = 1; k <= 8; k++) {
      c2 += term2;
      c3 += term3;
      term2 *= -z / ((2 * k + 1) * (2 * k + 2));
      term3 *= -z / ((2 * k + 2) * (2 * k + 3));
    }
  } else if (z > 0) {
    const s = Math.sqrt(z);
    c2 = (2 * Math.sin(s / 2) ** 2) / z;
    c3 = (s - Math.sin(s)) / (s * z);
  } else {
    const s = Math.sqrt(-z);
    c2 = (2 * Math.sinh(s / 2) ** 2) / -z;
    c3 = (Math.sinh(s) - s) / (s * -z);
  }
  const u2 = chi * chi * c2;
  const u3 = chi * chi * chi * c3;
  return { u1: chi - alpha * u3, u2, u3 };
}

/** The size and shape of the path, and where the craft is on it. */
export interface Conic {
  readonly mu: number;
  /** 1 / semi-major axis, 1/km. */
  readonly alpha: number;
  readonly eccentricity: number;
  /** Lowest distance from the centre, km. */
  readonly periapsis: number;
  /** Highest distance from the centre, km. Infinite when the craft escapes. */
  readonly apoapsis: number;
  /** Time for one revolution, s. Infinite when the craft escapes. */
  readonly period: number;
  /** Time since passing the lowest point, s. Negative when that point lies ahead. */
  readonly sincePeriapsis: number;
}

export function conic(mu: number, s: Vectors): Conic {
  const r = Math.hypot(s.x, s.y);
  const alpha = 2 / r - (s.vx * s.vx + s.vy * s.vy) / mu;
  const sigma = (s.x * s.vx + s.y * s.vy) / Math.sqrt(mu);
  const h = s.x * s.vy - s.y * s.vx;
  // Eccentricity times cosine and sine of the position on the path.
  const eCos = 1 - alpha * r;
  const eccentricity = Math.sqrt(Math.max(0, eCos * eCos + alpha * sigma * sigma));
  const periapsis = (h * h) / mu / (1 + eccentricity);

  let chi: number;
  if (alpha > 0) {
    const root = Math.sqrt(alpha);
    chi = Math.atan2(root * sigma, eCos) / root;
  } else if (alpha < 0) {
    const root = Math.sqrt(-alpha);
    chi = Math.atanh((root * sigma) / eCos) / root;
  } else {
    chi = sigma;
  }
  const closed = alpha > 0;
  return {
    mu,
    alpha,
    eccentricity,
    periapsis,
    apoapsis: closed ? (1 + eccentricity) / alpha : Infinity,
    period: closed ? (2 * Math.PI) / Math.sqrt(mu * alpha ** 3) : Infinity,
    sincePeriapsis: timeFromPeriapsis(mu, alpha, eccentricity, periapsis, chi),
  };
}

function timeFromPeriapsis(mu: number, alpha: number, e: number, rp: number, chi: number): number {
  return (rp * chi + e * universal(alpha, chi).u3) / Math.sqrt(mu);
}

/**
 * Time from now until the craft next crosses a given distance from the centre,
 * going down or up. Infinite if it never does.
 */
export function timeToRadius(path: Conic, radius: number, direction: 'down' | 'up'): number {
  const { mu, alpha, eccentricity: e, periapsis, sincePeriapsis, period } = path;
  if (radius < periapsis || radius > path.apoapsis || e === 0) return Infinity;
  // Half the distance term is sin² of half the angle on an ellipse, sinh² on a hyperbola.
  const half = (alpha * (radius - periapsis)) / e / 2;
  let chi: number;
  if (alpha > 0) {
    chi = (2 * Math.asin(Math.sqrt(Math.min(1, half)))) / Math.sqrt(alpha);
  } else if (alpha < 0) {
    chi = (2 * Math.asinh(Math.sqrt(-half))) / Math.sqrt(-alpha);
  } else {
    chi = Math.sqrt((2 * (radius - periapsis)) / e);
  }
  const fromPeriapsis = timeFromPeriapsis(mu, alpha, e, periapsis, chi);
  return nextPassage((direction === 'up' ? 1 : -1) * fromPeriapsis - sincePeriapsis, period);
}

/** Time from now until the next lowest point. Infinite if it lies behind an escaping craft. */
export function timeToPeriapsis(path: Conic): number {
  return nextPassage(-path.sincePeriapsis, path.period);
}

/** Time from now until the next highest point. Infinite when the craft escapes. */
export function timeToApoapsis(path: Conic): number {
  if (path.period === Infinity) return Infinity;
  return nextPassage(path.period / 2 - path.sincePeriapsis, path.period);
}

function nextPassage(time: number, period: number): number {
  if (period === Infinity) return time > 0 ? time : Infinity;
  const wrapped = time % period;
  return wrapped > 0 ? wrapped : wrapped + period;
}

/** Moves a coasting craft forwards or backwards in time by any amount. */
export function coast(mu: number, s: Vectors, seconds: number): Vectors {
  if (seconds === 0) return s;
  const rootMu = Math.sqrt(mu);
  const r0 = Math.hypot(s.x, s.y);
  const sigma0 = (s.x * s.vx + s.y * s.vy) / rootMu;
  const alpha = 2 / r0 - (s.vx * s.vx + s.vy * s.vy) / mu;

  let dt = seconds;
  if (alpha > 0) {
    // Whole revolutions change nothing, so leave them out.
    const period = (2 * Math.PI) / Math.sqrt(mu * alpha ** 3);
    dt -= Math.round(dt / period) * period;
  }
  const chi = solveChi(alpha, r0, sigma0, rootMu * dt);

  const { u1, u2 } = universal(alpha, chi);
  const f = 1 - u2 / r0;
  const g = (r0 * u1 + sigma0 * u2) / rootMu;
  const x = f * s.x + g * s.vx;
  const y = f * s.y + g * s.vy;
  const r = Math.hypot(x, y);
  const fDot = (-rootMu * u1) / (r * r0);
  const gDot = 1 - u2 / r;
  return { x, y, vx: fDot * s.x + gDot * s.vx, vy: fDot * s.y + gDot * s.vy };
}

/**
 * Finds chi for a given time. Time always grows with chi, so there is exactly one answer.
 * Newton's method does the work inside a bracket; when a step would leave the bracket or
 * stops helping, the bracket is halved instead.
 */
function solveChi(alpha: number, r0: number, sigma0: number, target: number): number {
  if (target === 0) return 0;
  const error = (chi: number) => {
    const { u1, u2, u3 } = universal(alpha, chi);
    return {
      value: r0 * u1 + sigma0 * u2 + u3 - target,
      slope: r0 * (1 - alpha * u2) + sigma0 * u1 + u2,
    };
  };

  const sign = Math.sign(target);
  let near = 0;
  let far =
    sign * Math.min(Math.abs(target) / r0, 1 / Math.sqrt(Math.abs(alpha) || Infinity) || Infinity);
  if (!Number.isFinite(far) || far === 0) far = target / r0;
  while (error(far).value * sign < 0) {
    near = far;
    far *= 2;
  }

  let low = Math.min(near, far);
  let high = Math.max(near, far);
  let chi = (low + high) / 2;
  let lastStep = high - low;
  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const { value, slope } = error(chi);
    if (value === 0) return chi;
    if (value > 0) high = chi;
    else low = chi;
    let next = chi - value / slope;
    if (!(next > low && next < high) || Math.abs(next - chi) > lastStep / 2)
      next = (low + high) / 2;
    lastStep = Math.abs(next - chi);
    if (next === chi || lastStep <= 1e-15 * Math.abs(next)) return next;
    chi = next;
  }
  return chi;
}

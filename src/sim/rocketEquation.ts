import { STANDARD_GRAVITY } from '../data/bodies.ts';
import type { RocketBody } from './rocketAscent.ts';

/** What one stage can do in empty space, with everything above it still on board. */
export interface StageSpeed {
  /** m/s. The first stage includes the time with boosters beside it. */
  readonly deltaV: number;
  /** Seconds at full thrust. */
  readonly burn: number;
  /** Thrust against its weight at the start of the stage. The first one at the ground, in the air. */
  readonly lift: number;
}

export const flowOf = (engine: { readonly thrust: number; readonly isp: number }): number =>
  engine.thrust / (engine.isp * STANDARD_GRAVITY);

export const massOfRocket = ({ stages, boosters, fairing, payload }: RocketBody): number =>
  stages.reduce((sum, one) => sum + one.dryMass + one.propellant, fairing + payload) +
  (boosters ? boosters.count * (boosters.dryMass + boosters.propellant) : 0);

/** The rocket equation, stage by stage. The fairing leaves with the first stage. */
export function stageSpeeds(body: RocketBody): StageSpeed[] {
  let mass = massOfRocket(body);
  const { boosters } = body;
  return body.stages.map((stage, at) => {
    const thrust = stage.engines * stage.thrust;
    const flow = stage.engines * flowOf(stage);
    const start = mass;
    let fuel = stage.propellant;
    let speed = 0;
    let lift = thrust;
    if (at === 0) {
      lift = stage.engines * stage.seaThrust;
      if (boosters && boosters.count > 0) {
        lift += boosters.count * boosters.seaThrust;
        const time = Math.min(boosters.propellant / flowOf(boosters), fuel / flow);
        const all = flow + boosters.count * flowOf(boosters);
        const push = thrust + boosters.count * boosters.thrust;
        speed += (push / all) * Math.log(mass / (mass - all * time));
        mass -= all * time + boosters.count * boosters.dryMass;
        fuel -= flow * time;
      }
    }
    speed += stage.isp * STANDARD_GRAVITY * Math.log(mass / (mass - fuel));
    mass -= fuel + stage.dryMass + (at === 0 ? body.fairing : 0);
    return {
      deltaV: speed,
      burn: stage.propellant / flow,
      lift: lift / (start * STANDARD_GRAVITY),
    };
  });
}

export const totalSpeed = (body: RocketBody): number =>
  stageSpeeds(body).reduce((sum, one) => sum + one.deltaV, 0);

/**
 * The payload with which nothing would be left over, if a flight with the present one ends with
 * `margin` m/s too many or too few. Quick enough for every movement of the mouse.
 */
export function payloadFor(body: RocketBody, margin: number): number {
  const wanted = totalSpeed(body) - margin;
  const speedWith = (payload: number) => totalSpeed({ ...body, payload });
  if (speedWith(0) <= wanted) return 0;
  let light = 0;
  let heavy = body.payload + massOfRocket(body) * 0.05;
  while (speedWith(heavy) > wanted) {
    light = heavy;
    heavy *= 2;
  }
  for (let i = 0; i < 24; i++) {
    const middle = (light + heavy) / 2;
    if (speedWith(middle) > wanted) light = middle;
    else heavy = middle;
  }
  return light;
}

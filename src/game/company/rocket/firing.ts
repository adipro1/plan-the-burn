import { STAND } from '../../../data/company/rockets.ts';
import type { Company, TestStrength } from '../state.ts';
import { chanceOfRocket, crewPrice, firingOffer } from './agency.ts';
import { engineLesson } from './faults.ts';
import type { EngineLessons } from './faults.ts';
import { hangarOf } from './hangar.ts';
import type { BuiltRocket } from './hangar.ts';
import type { StandOffer } from './stand.ts';

/** The choice between the pad and the stand for the finished rocket, with all that it depends on. */
export interface FiringChoice {
  /** The second firing of a rocket is the harder one. */
  readonly how: TestStrength;
  readonly offer: StandOffer;
  /** Middle of the estimate as it is today, and as it would be after the firing. */
  readonly now: number;
  readonly after: number;
  /** Firing first is the wiser way for this rocket. */
  readonly advised: boolean;
  /** Nobody has ever used the stand. */
  readonly first: boolean;
}

const middle = ([low, high]: readonly [number, number]) => (low + high) / 2;

/** The rocket whose chances were worked out last. It flies every kind of failure, so it is kept. */
let last: { readonly key: string; readonly now: number; readonly after: number } | null = null;
function chancesOf(rocket: BuiltRocket, how: TestStrength): { now: number; after: number } {
  const { plan, payload, goal, risks, firings } = rocket;
  const key = JSON.stringify([plan, payload, goal, risks, firings?.map((one) => one.how), how]);
  if (last?.key !== key)
    last = {
      key,
      now: middle(chanceOfRocket(rocket)),
      after: middle(chanceOfRocket(rocket, how)),
    };
  return last;
}

/** The chance of the finished rocket, with what its firings have shown. */
export const chanceNow = (rocket: BuiltRocket): number => chancesOf(rocket, 'normal').now;

/**
 * Null while the stand is closed or nobody can pay for it. A firing is advised once for each
 * rocket: if its chance is poor, or if a client pays for the flight and it is not very good yet.
 * It has to help by a few points, and even an explosion must leave the money for the launch.
 */
export function firingChoice(company: Company): FiringChoice | null {
  const { rocket, engines } = hangarOf(company);
  const offer = firingOffer(company);
  if (!rocket || !offer || company.money < offer.price) return null;
  const how = (rocket.firings?.length ?? 0) > 0 ? 'hard' : 'normal';
  const { now, after } = chancesOf(rocket, how);
  const { own, client, gain } = STAND.advise;
  const advised =
    how === 'normal' &&
    now < (rocket.job === null ? own : client) &&
    after - now >= gain &&
    company.money >= offer.price + offer.risk + crewPrice(company);
  const first = Object.values(engines).every(({ fired }) => fired === 0);
  return { how, offer, now, after, advised, first };
}

/** How well the agency knows a type of engine, from 1, never used, to 3. */
export function knownAs(lessons: EngineLessons | undefined): 1 | 2 | 3 {
  const left = engineLesson(lessons);
  if (left >= 1) return 1;
  return left > STAND.trusted ? 2 : 3;
}

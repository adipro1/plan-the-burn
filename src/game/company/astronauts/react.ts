import {
  CALL_INFOS,
  type Call,
  EXAM,
  GIFTED,
  SITUATIONS,
  type Situation,
  type SituationInfo,
} from '../../../data/company/astronauts.ts';
import type { Dice } from '../rocket/faults.ts';
import { type Astronaut, type CallEnd, type Fate, flawOf, infoOf, strengthsOf } from './crew.ts';

/**
 * How one of the astronauts takes it when something goes wrong. It never changes the calculated
 * flight: it says which calls the player gets, how exactly they are done, and how long they take.
 */
export interface Reaction {
  readonly person: string;
  readonly situation: Situation;
  /** 0 calm, 1 beside themselves. */
  readonly stress: number;
  /** Seconds in which nothing happens at all. */
  readonly frozen: number;
  /** The best first. At most three. */
  readonly calls: readonly {
    readonly call: Call;
    /** The chance that it is done well, 0 to 1. */
    readonly exact: number;
    readonly seconds: number;
  }[];
  /** What the person does if nobody says anything. */
  readonly first: Call;
  /** The thing that was never said shows now. */
  readonly secret: boolean;
}

const limit = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));

/** 0 to 1: how frightened somebody is. Nerve, a calm nature and practice stand against it. */
export function stressOf(one: Astronaut, situation: Situation): number {
  const calm = strengthsOf(one.person).reduce((sum, { calm: by = 0 }) => sum + by, 0);
  const { fear = 0 } = flawOf(one.person);
  const mood = (0.6 - one.mood) * 0.15;
  return limit(SITUATIONS[situation].fear + fear + mood - calm - one.skills.nerve * 0.06, 0, 1);
}

export function reactionOf(one: Astronaut, situation: Situation, dice: Dice): Reaction {
  const { person, skills, tired, drilled } = one;
  const info: SituationInfo = SITUATIONS[situation];
  const gifts = strengthsOf(person);
  const flaw = flawOf(person);
  const { secret } = infoOf(person);
  // Always the same number of dice, whoever it is.
  const [halts, breath] = [dice(), dice()];
  const stress = stressOf(one, situation);
  const hit = secret.hurts.includes(situation);
  const burden = hit ? secret.by * (one.secret === 'hidden' ? 1 : 0.3) : 0;
  const practice = EXAM.drilled * Math.min(2, drilled[situation] ?? 0);
  const exact =
    gifts.reduce((sum, { exact: by = 0 }) => sum + by, 0) +
    (flaw.exact ?? 0) +
    practice -
    burden -
    0.4 * stress -
    0.25 * Math.max(0, tired - 0.35);
  const pace =
    gifts.reduce((product, { pace: by = 1 }) => product * by, 1) *
    (flaw.pace ?? 1) *
    (1 + 0.6 * stress + 0.25 * tired) *
    (0.94 + 0.12 * breath);
  const frozen = stress > 0.3 && halts < stress ? 5 : 0;
  const calls = info.calls
    .filter((call) => {
      if (call === flaw.never) return false;
      const { skill, needs } = CALL_INFOS[call];
      return (
        gifts.some(({ offers }) => offers === call) ||
        skills[skill === 'own' ? info.skill : skill] >= needs
      );
    })
    .map((call) => {
      const { skill, exact: base, more, seconds } = CALL_INFOS[call];
      const gifted = gifts.some(({ offers }) => offers === call);
      const able = skills[skill === 'own' ? info.skill : skill];
      return {
        call,
        exact: limit(base + more * able + (gifted ? GIFTED.exact : 0) + exact, 0.1, 0.97),
        seconds: Math.round(seconds * pace * (gifted ? GIFTED.pace : 1) + frozen),
      };
    })
    .toSorted((a, b) => worth(b) - worth(a));
  const first =
    calls.find(({ call }) => call === flaw.first) ??
    calls.find(({ call }) => gifts.some(({ offers }) => offers === call)) ??
    calls[0];
  if (!first) throw new Error(`Nobody can do anything about ${situation}.`);
  const others = calls.filter((one_) => one_ !== first).slice(0, 2);
  return {
    person,
    situation,
    stress,
    frozen,
    calls: calls.filter((one_) => one_ === first || others.includes(one_)),
    first: first.call,
    secret: one.secret === 'hidden' && (hit || secret.at === situation),
  };
}
const worth = ({ exact, seconds }: { exact: number; seconds: number }) => exact - seconds * 0.012;

/** Does it. Half means that it works, but slowly and with an ugly noise. */
export function tryCall(exact: number, dice: Dice): CallEnd {
  const luck = dice();
  return luck < exact ? 'well' : luck < exact + (1 - exact) * 0.4 ? 'half' : 'badly';
}

/** What a flight that went wrong does to somebody on board. */
export interface Risk {
  /** 0 to 1: how bad it is for people without any help. */
  readonly danger: number;
  /** Toni or somebody on board has said aloud that this is a bad idea, and the player went on. */
  readonly warned: boolean;
  readonly escape: boolean;
  readonly spare: boolean;
}

/**
 * Nobody dies by dice alone. Without a warning that was heard and passed over, the worst is an
 * injury. With the switch off, whoever would have died stops flying.
 */
export function fateOf(
  { danger, warned, escape, spare }: Risk,
  one: { readonly skills: Pick<Astronaut['skills'], 'nerve'> },
  mortal: boolean,
  dice: Dice,
): Fate {
  const luck = dice();
  const guard = (escape ? 0.4 : 1) * (spare ? 0.6 : 1) * (1 - 0.03 * one.skills.nerve);
  const harm = danger * guard;
  if (luck < harm * 0.6 && warned) return mortal ? 'lost' : 'retired';
  if (luck < harm) return 'hurt';
  if (luck < harm + danger * 0.3) return 'scared';
  return danger > 0.3 ? 'proud' : 'fine';
}

/** Who on board says it aloud: the one who knows most about it. */
export function warnerOf(crew: readonly Astronaut[], situation: Situation): string | null {
  const { skill } = SITUATIONS[situation];
  return crew.toSorted((a, b) => b.skills[skill] - a.skills[skill])[0]?.person ?? null;
}

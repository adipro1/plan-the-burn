import {
  DAMAGE,
  type Damage,
  EVENTS,
  type EventEffect,
  type EventKey,
  GUESTS,
  GUEST_INFOS,
  GUEST_JOB,
  LIVE_JOB,
  MODULES,
  MODULE_INFOS,
  type ModuleKey,
  STATION,
  STATION_CREW,
  SUPPLY_JOB,
  VISIT,
  moduleJob,
} from '../../../data/company/orbital.ts';
import { isProud } from '../crew.ts';
import {
  type Astronaut,
  areEnemies,
  areFriends,
  cameBack,
  changeBond,
  cheer,
  chemistry,
  corpsOf,
  isMortal,
  isReady,
  share,
} from '../astronauts/crew.ts';
import { book, roll, schedule, tell } from '../engine.ts';
import type { Change, Handlers, Refusal } from '../engine.ts';
import { addFame } from '../fame.ts';
import type { Company } from '../state.ts';
import { type WalkChoice, endWalk, flyWalk, planWalk } from './spacewalk.ts';
import { guestArrives, guestTurnsBack } from './tourists.ts';
import type { Orbital, Resident, StationEvent } from './state.ts';

/**
 * The own station with people in it. While it has food and air it runs by itself: once a week it
 * eats, breathes, works and gets on with each other. Every few weeks one thing happens that needs
 * an answer, and Toni says so long before anything runs out.
 *
 * How it is joined: `moveIn` when a crew has docked, `supply` when groceries have arrived,
 * `dockModule` when a module has. `isUp` says who is not on the ground.
 */

/** The station from the moment on which somebody lives there. */
export function orbitalOf(company: Company): Orbital {
  if (!company.orbital) {
    company.orbital = {
      since: company.day,
      modules: [],
      next: null,
      residents: [],
      food: 380,
      air: 460,
      broken: [],
      reminded: null,
      weeks: 0,
      event: null,
      told: null,
      met: {},
      walk: null,
      walks: 0,
      letters: null,
      visit: null,
      past: [],
    };
    schedule(company, company.day + 7, 'orbital-week');
    schedule(company, company.day + 16, 'orbital-event');
  }
  return company.orbital;
}

/** Everybody who is above now, guests' crews included. They neither train nor fly. */
export function isUp({ orbital }: Company, person: string): boolean {
  if (!orbital) return false;
  const { residents, visit } = orbital;
  return (
    residents.some((one) => one.person === person) ||
    (visit !== null &&
      ['up', 'trouble', 'told'].includes(visit.stage) &&
      visit.crew.includes(person))
  );
}
/** Healthy, and here. */
export const isFree = (company: Company, one: Astronaut): boolean =>
  isReady(one) && !isUp(company, one.person);
/** Who could go up. */
export const onGround = (company: Company): Astronaut[] =>
  (company.astronauts?.crew ?? []).filter((one) => isFree(company, one));

/** Whether the station asks for this flight now. Its jobs come from its own screen, not from a client. */
export function stationWants(company: Company, job: string): boolean {
  const { orbital } = company;
  if (!orbital) return false;
  if (job === SUPPLY_JOB) return Math.min(orbital.food, orbital.air) < roomOf(orbital) - 50;
  if (job === GUEST_JOB) return orbital.visit?.stage === 'signed';
  if (job === LIVE_JOB) {
    const taken = orbital.residents.length + (orbital.visit ? STATION_CREW + 1 : 0);
    return bedsOf(orbital) >= taken + STATION_CREW;
  }
  return orbital.next !== null && job === moduleJob(orbital.next);
}
/** What the player has asked for up there, or what is missing. It stands on top of the jobs. */
export function stationCalls(company: Company): string[] {
  const { orbital } = company;
  if (!orbital) return [];
  const low = orbital.residents.length > 0 && daysLeft(orbital) <= STATION.reminds * 2;
  return [
    ...(low ? [SUPPLY_JOB] : []),
    GUEST_JOB,
    ...(orbital.next ? [moduleJob(orbital.next)] : []),
    ...(orbital.residents.length === 0 ? [LIVE_JOB] : []),
  ].filter((job) => stationWants(company, job));
}
/** A rocket with something for the station is up, or has not got there. */
export function stationFlown(
  company: Company,
  job: string,
  people: readonly string[],
  there: boolean,
): void {
  const { visit } = orbitalOf(company);
  if (job === GUEST_JOB) {
    // Whoever really sits beside the guest looks after them.
    const [a, b] = people;
    if (visit && a !== undefined && b !== undefined)
      orbitalOf(company).visit = { ...visit, crew: [a, b] };
    if (there) guestArrives(company);
    else guestTurnsBack(company);
    return;
  }
  if (!there) return;
  if (job === SUPPLY_JOB) return supply(company);
  if (job === LIVE_JOB) return moveIn(company, people);
  const key = MODULES.find((one) => moduleJob(one) === job);
  if (key) dockModule(company, key);
}

const sum = (modules: readonly ModuleKey[], what: 'beds' | 'holds' | 'mood'): number =>
  modules.reduce((all, key) => all + (MODULE_INFOS[key][what] ?? 0), 0);
export const bedsOf = ({ modules }: Orbital): number => sum(modules, 'beds');
/** kg of food, and as much air. */
export const roomOf = ({ modules }: Orbital): number => STATION.holds + sum(modules, 'holds');

/** kW that it makes and needs. */
export function powerOf({ modules, broken }: Orbital): {
  readonly makes: number;
  readonly needs: number;
  /** 0 to 1: how much of what it needs is there. */
  readonly share: number;
} {
  let makes: number = STATION.makes - (broken.includes('wing') ? DAMAGE.wing.power : 0);
  let needs: number = STATION.needs;
  for (const key of modules) {
    const { power } = MODULE_INFOS[key];
    if (power < 0) makes -= power;
    else needs += power;
  }
  return { makes, needs, share: Math.min(1, makes / needs) };
}

/** kg a day of each, for so many people. A module without power does not help. */
export function usageOf(
  orbital: Orbital,
  people = orbital.residents.length,
): { readonly food: number; readonly air: number } {
  const { modules, broken } = orbital;
  const help = powerOf(orbital).share;
  const factor = (what: 'food' | 'air') =>
    modules.reduce((all, key) => all * (1 - (1 - (MODULE_INFOS[key][what] ?? 1)) * help), 1);
  return {
    food: people * STATION.food * factor('food'),
    air: people * STATION.air * factor('air') + (broken.includes('leak') ? DAMAGE.leak.air : 0),
  };
}
/** Days that both last. Infinity while nobody is there and nothing leaks. */
export function daysLeft(orbital: Orbital): number {
  const { food, air } = usageOf(orbital);
  return Math.floor(
    Math.min(food > 0 ? orbital.food / food : Infinity, air > 0 ? orbital.air / air : Infinity),
  );
}

/** Where the mood of somebody up there settles. */
export function settles(company: Company, { person, since }: Resident): number {
  const orbital = orbitalOf(company);
  const corps = corpsOf(company);
  const others = orbital.residents.filter((one) => one.person !== person);
  const help = powerOf(orbital).share;
  return share(
    0.5 +
      sum(orbital.modules, 'mood') * help +
      (others.some((one) => areFriends(corps, person, one.person)) ? 0.12 : 0) -
      (others.some((one) => areEnemies(corps, person, one.person)) ? 0.2 : 0) -
      (others.length === 0 ? 0.1 : 0) -
      (1 - help) * 0.4 -
      (company.day - since > STATION.long ? 0.25 : 0),
  );
}

const personOf = (company: Company, person: string): Astronaut | undefined =>
  corpsOf(company).crew.find((one) => one.person === person);

/** M in four weeks for what they find out. */
export function researchOf(company: Company): number {
  const { orbital } = company;
  if (!orbital) return 0;
  const antenna = orbital.broken.includes('antenna') ? DAMAGE.antenna.research : 1;
  const all = orbital.residents.reduce((money, { person }) => {
    const one = personOf(company, person);
    if (!one) return money;
    return money + STATION.research * (0.5 + one.skills.science * 0.1) * (0.6 + 0.6 * one.mood);
  }, 0);
  return all * antenna * powerOf(orbital).share;
}

/** What could be docked next, and why not. */
export function moduleClosed({ orbital }: Company, key: ModuleKey): Refusal | null {
  if (orbital?.modules.includes(key)) return 'orbital-has-it';
  const { after } = MODULE_INFOS[key];
  if (after && !orbital?.modules.includes(after)) return 'orbital-needs-living';
  return null;
}
/** What the next module will be. Its rocket is a normal job, see `MODULE_JOBS`. */
export function chooseModule(key: ModuleKey | null): Change {
  return (company) => {
    if (key !== null) {
      const why = moduleClosed(company, key);
      if (why !== null) return why;
    }
    orbitalOf(company).next = key;
    return null;
  };
}
/** The module has arrived and hangs in its place. */
export function dockModule(company: Company, key: ModuleKey): void {
  const orbital = orbitalOf(company);
  if (orbital.modules.includes(key)) return;
  orbital.modules.push(key);
  orbital.fresh = key;
  if (orbital.next === key) orbital.next = null;
  for (const { person } of orbital.residents) {
    const one = personOf(company, person);
    if (one) cheer(one, 0.12);
  }
  tell(company, 'orbital-module', { module: key });
}
/** The player has seen how it came. */
export function seeModule(): Change {
  return (company) => {
    orbitalOf(company).fresh = null;
    return null;
  };
}
/** Food and air have arrived. */
export function supply(company: Company, kg: number = STATION.supply): void {
  const orbital = orbitalOf(company);
  const room = roomOf(orbital);
  orbital.food = Math.max(orbital.food, Math.min(room, orbital.food + kg / 2));
  orbital.air = Math.max(orbital.air, Math.min(room, orbital.air + kg / 2));
  orbital.reminded = null;
}

/** Why these people cannot live there now, or null. */
export function moveClosed(company: Company, people: readonly string[]): Refusal | null {
  const orbital = company.orbital;
  if (!orbital?.modules.includes('living')) return 'orbital-needs-living';
  if (people.length === 0) return 'astronaut-too-few';
  if (people.some((one) => isUp(company, one) || !isPersonReady(company, one)))
    return 'astronaut-away';
  if (orbital.residents.length + people.length > bedsOf(orbital)) return 'orbital-no-beds';
  return null;
}
const isPersonReady = (company: Company, person: string) => {
  const one = personOf(company, person);
  return one !== undefined && isReady(one);
};
/** A crew has docked and stays. They bring what they eat in the first weeks. */
export function moveIn(company: Company, people: readonly string[]): void {
  const orbital = orbitalOf(company);
  for (const person of people) {
    if (orbital.residents.some((one) => one.person === person)) continue;
    orbital.residents.push({ person, since: company.day });
    const one = personOf(company, person);
    if (!one) continue;
    cheer(one, 0.15);
    // Nobody has a place in the training centre from up there.
    one.station = 'rest';
  }
  orbital.food = Math.min(roomOf(orbital), orbital.food + 30 * people.length);
}
/** They come home in the ship that has waited there. */
export function comeHome(people: readonly string[]): Change {
  return (company) => {
    const orbital = orbitalOf(company);
    if (orbital.walk?.end === null) return 'orbital-outside';
    const here = orbital.residents.filter(({ person }) => people.includes(person));
    if (here.length === 0) return 'astronaut-away';
    for (const { person, since } of here) leave(company, person, company.day - since > 60);
    return null;
  };
}
function leave(company: Company, person: string, proud = false): void {
  const orbital = orbitalOf(company);
  orbital.residents = orbital.residents.filter((one) => one.person !== person);
  if (orbital.event && orbital.event.who.includes(person)) orbital.event = null;
  const one = personOf(company, person);
  if (!one) return;
  cameBack(company, person, proud ? 'proud' : 'fine');
  // Weeks without weight. The legs have forgotten everything.
  one.tired = Math.max(one.tired, 0.5);
}

const WEEKS_TO_PAY = 4;

function passWeek(company: Company): void {
  const orbital = orbitalOf(company);
  const { residents } = orbital;
  orbital.weeks++;
  const { food, air } = usageOf(orbital);
  orbital.food = Math.max(0, orbital.food - food * 7);
  orbital.air = Math.max(0, orbital.air - air * 7);
  const corps = corpsOf(company);
  for (const resident of residents) {
    const one = personOf(company, resident.person);
    if (!one) continue;
    one.mood = share(one.mood + (settles(company, resident) - one.mood) * 0.2);
    one.tired = share(one.tired - 0.05);
    one.skills.science = Math.min(10, one.skills.science + 0.04);
    one.skills.hands = Math.min(10, one.skills.hands + 0.03);
  }
  residents.forEach((a, i) => {
    // In a tin above the clouds everything goes faster, for better and for worse.
    for (const b of residents.slice(i + 1))
      changeBond(corps, a.person, b.person, 0.05 * chemistry(a.person, b.person));
  });
  if (orbital.weeks % WEEKS_TO_PAY === 0) {
    const friends = orbital.past.filter(({ friend }) => friend).length;
    if (residents.length > 0) {
      book(company, 'satellite', researchOf(company));
      book(company, 'operations', -STATION.upkeep);
    }
    book(company, 'contract', friends * VISIT.friend);
  }
  if (residents.length === 0) return;
  if (orbital.food <= 0 || orbital.air <= 0) {
    // Nobody waits for the last breath. The ship is always there.
    if (orbital.walk?.end === null) orbital.walk = null;
    for (const { person } of residents) {
      leave(company, person);
      const one = personOf(company, person);
      if (one) cheer(one, -0.35);
    }
    orbital.event = null;
    addFame(company, -0.05);
    tell(company, 'orbital-empty', {}, true);
    return;
  }
  const days = daysLeft(orbital);
  if (days <= STATION.reminds && orbital.reminded === null) {
    orbital.reminded = company.day;
    tell(
      company,
      'orbital-low',
      { days, what: orbital.food / food < orbital.air / air ? 'food' : 'air' },
      true,
    );
  }
}

/** Whether something can happen now. */
function canHappen(company: Company, key: EventKey): boolean {
  const orbital = orbitalOf(company);
  const { module, people = 1 } = EVENTS[key];
  if (module && !orbital.modules.includes(module)) return false;
  if (orbital.residents.length < people) return false;
  if ((key === 'wing' || key === 'antenna') && orbital.broken.includes(key)) return false;
  if (key === 'hiss' && orbital.broken.includes('leak')) return false;
  // The first weeks are for looking out of the window.
  if (key === 'wing' && orbital.weeks < 6) return false;
  if (key === 'homesick' && orbital.weeks < 4) return false;
  return true;
}
/** The telescope of chapter 2 has trouble once, as soon as somebody up there could help. */
const seesTelescope = ({ hangar, orbital }: Company): boolean =>
  (hangar?.jobs['the-eye'] ?? 0) >= 3 &&
  orbital !== undefined &&
  orbital.met.telescope === undefined &&
  orbital.walks > 0;

function happen(company: Company): void {
  const orbital = orbitalOf(company);
  const { residents, met } = orbital;
  const [first, last] = STATION.between;
  schedule(
    company,
    company.day + Math.round(first + (last - first) * roll(company)),
    'orbital-event',
  );
  if (isProud(company)) return;
  if (residents.length === 0 || orbital.event || orbital.told || orbital.walk) return;
  if (orbital.visit && orbital.visit.stage !== 'signed') return;
  const dice = [roll(company), roll(company), roll(company)] as const;
  const people = residents.map(({ person }) => person);
  const who = people[Math.floor(dice[1] * people.length)] ?? people[0];
  if (who === undefined) return;
  const others = people.filter((one) => one !== who);
  let other = others[Math.floor(dice[2] * others.length)] ?? null;
  let key: EventKey | 'telescope' = 'birthday';
  if (seesTelescope(company)) key = 'telescope';
  else {
    const able = (Object.keys(EVENTS) as EventKey[]).filter((one) => canHappen(company, one));
    // What has not been for the longest time comes first, so nothing is seen twice in a year.
    const old = able.toSorted((a, b) => (met[a] ?? -1) - (met[b] ?? -1));
    const fresh = old.filter((one) => met[one] === undefined);
    const from = fresh.length > 0 ? fresh : old.slice(0, 3);
    key = from[Math.floor(dice[0] * from.length)] ?? 'birthday';
  }
  if (key === 'quarrel') {
    const corps = corpsOf(company);
    other =
      others.toSorted(
        (a, b) => (corps.bonds[pair(who, a)] ?? 0) - (corps.bonds[pair(who, b)] ?? 0),
      )[0] ?? other;
  }
  orbital.event = { key, day: company.day, who: [who, other] };
  met[key] = company.day;
  tell(company, 'orbital-event', { event: key, person: who }, true);
}
const pair = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** The chance that an answer goes well, for the one it is about. 1 where nothing can go wrong. */
export function chanceOf(company: Company, { key, who }: StationEvent, choice: 0 | 1): number {
  if (key === 'telescope') return 1;
  const { skill, base = 1, each = 0 } = EVENTS[key].choices[choice];
  if (!skill) return 1;
  const one = personOf(company, who[0]);
  return Math.min(0.95, base + each * (one?.skills[skill] ?? 0));
}

export function answerEvent(choice: 0 | 1): Change {
  return (company) => {
    const orbital = orbitalOf(company);
    const { event } = orbital;
    if (!event) return 'nothing-to-answer';
    const well = roll(company) < chanceOf(company, event, choice);
    orbital.event = null;
    const { well: good, badly }: { well: EventEffect; badly?: EventEffect } =
      event.key === 'telescope' ? TELESCOPE[choice] : EVENTS[event.key].choices[choice];
    const effect = well ? good : (badly ?? good);
    take(company, event, effect);
    // Whoever has to go outside sees at the hatch how it goes on.
    orbital.told = effect.walk ? null : { ...event, choice, well };
    if (effect.walk) {
      orbital.broken = [...orbital.broken.filter((one) => one !== effect.walk), effect.walk];
      tell(company, 'orbital-walk', { damage: effect.walk });
    }
    return null;
  };
}
const TELESCOPE: readonly [{ well: EventEffect }, { well: EventEffect }] = [
  { well: { walk: 'telescope' } },
  { well: { breaks: 'telescope' } },
];

function take(company: Company, { who: [person, other] }: StationEvent, effect: EventEffect) {
  const orbital = orbitalOf(company);
  const corps = corpsOf(company);
  const { mood = 0, all = 0, bond = 0, food = 0, air = 0, money = 0, fame, breaks } = effect;
  for (const resident of orbital.residents) {
    const one = personOf(company, resident.person);
    if (one) cheer(one, all + (resident.person === person ? mood : 0));
  }
  if (bond && other) changeBond(corps, person, other, bond);
  const room = roomOf(orbital);
  // A leak or a fire never takes the last of it. There is always time to answer.
  const less = (now: number, by: number) => Math.min(room, Math.max(Math.min(now, 60), now + by));
  if (food) orbital.food = less(orbital.food, food);
  if (air) orbital.air = less(orbital.air, air);
  if (money) book(company, money > 0 ? 'satellite' : 'operations', money);
  if (fame) addFame(company, fame);
  if (breaks && !orbital.broken.includes(breaks)) orbital.broken.push(breaks);
}
export function closeEvent(): Change {
  return (company) => {
    orbitalOf(company).told = null;
    return null;
  };
}

/** Who could go outside now, with who would watch from inside. */
export const walkers = (company: Company): Astronaut[] =>
  (company.orbital?.residents ?? []).flatMap(({ person }) => {
    const one = personOf(company, person);
    return one && isReady(one) ? [one] : [];
  });

/** Somebody puts on the suit. All dice are thrown here, and every answer is saved after it. */
export function beginWalk(kind: Damage, person: string): Change {
  return (company) => {
    const orbital = orbitalOf(company);
    if (orbital.walk) return 'orbital-outside';
    if (!orbital.broken.includes(kind)) return 'nothing-to-answer';
    const crew = walkers(company);
    const one = crew.find((other) => other.person === person);
    if (!one) return 'astronaut-away';
    const mate = crew
      .filter((other) => other !== one)
      .toSorted((a, b) => b.skills.hands - a.skills.hands)[0];
    const plan = planWalk(kind, one, mate ?? null, () => roll(company), {
      mortal: isMortal(company),
    });
    orbital.walk = { plan, choices: [], end: null };
    return null;
  };
}
export function answerWalk(choice: WalkChoice): Change {
  return (company) => {
    const orbital = orbitalOf(company);
    const { walk } = orbital;
    if (!walk || walk.end) return 'nothing-to-answer';
    const { next } = flyWalk(walk.plan, walk.choices);
    if (!next?.options.some(({ key }) => key === choice)) return 'no-such-answer';
    walk.choices = [...walk.choices, choice];
    if (flyWalk(walk.plan, walk.choices).end) finishWalk(company, orbital);
    return null;
  };
}
/** What it changes counts as soon as the last word is said, whoever watches the rest. */
function finishWalk(company: Company, orbital: Orbital): void {
  const { walk } = orbital;
  if (!walk) return;
  const { plan } = walk;
  const end = endWalk(plan, walk.choices);
  walk.end = end;
  orbital.walks++;
  orbital.air = Math.max(Math.min(orbital.air, 60), orbital.air - 8);
  const { person, mate, kind } = plan;
  const one = personOf(company, person);
  if (end.outcome === 'success') {
    orbital.broken = orbital.broken.filter((other) => other !== kind);
    if (kind === 'telescope') book(company, 'contract', DAMAGE.telescope.pays);
    addFame(company, kind === 'telescope' ? 0.06 : 0.03);
  }
  if (!one) return;
  one.drilled.outside = (one.drilled.outside ?? 0) + 1;
  switch (end.fate) {
    case 'proud':
      cheer(one, 0.25);
      one.skills.nerve = Math.min(10, one.skills.nerve + 0.5);
      one.skills.hands = Math.min(10, one.skills.hands + 0.4);
      if (mate) changeBond(corpsOf(company), person, mate, 0.12);
      return;
    case 'fine':
      cheer(one, 0.05);
      return;
    case 'scared':
      cheer(one, -0.2);
      if (mate) changeBond(corpsOf(company), person, mate, 0.2);
      return;
    default:
      orbital.residents = orbital.residents.filter((other) => other.person !== person);
      cameBack(company, person, end.fate, 'spacewalk');
  }
}
export function closeWalk(): Change {
  return (company) => {
    const orbital = orbitalOf(company);
    if (!orbital.walk?.end) return 'orbital-outside';
    orbital.walk = null;
    return null;
  };
}

/** Rich people who have written. New letters come every few weeks. */
export function lettersOf({ orbital, day }: Company): readonly (typeof GUESTS)[number][] {
  if (!orbital?.letters || day < orbital.letters.day) return [];
  return orbital.letters.guests;
}
export function writeLetters(company: Company, orbital: Orbital): void {
  const been = new Set([
    ...orbital.past.map(({ guest }) => guest),
    ...(orbital.visit ? [orbital.visit.guest] : []),
  ]);
  const left = GUESTS.filter((one) => !been.has(one));
  while (left.length > VISIT.letters) left.splice(Math.floor(roll(company) * left.length), 1);
  // The best payer lies on top.
  orbital.letters = {
    day: company.day,
    guests: left.toSorted((a, b) => GUEST_INFOS[b].pay - GUEST_INFOS[a].pay),
  };
}

export const orbitalHandlers: Handlers = {
  'orbital-week'(company) {
    if (!company.orbital) return;
    passWeek(company);
    const { orbital } = company;
    const { letters } = orbital;
    const opens = orbital.residents.length > 0 && orbital.weeks >= 5;
    if (opens && !orbital.visit && (!letters || company.day - letters.day >= VISIT.fresh)) {
      writeLetters(company, orbital);
      if (orbital.letters && orbital.letters.guests.length > 0 && !letters)
        tell(company, 'orbital-letters', {}, true);
    }
    schedule(company, company.day + 7, 'orbital-week');
  },
  'orbital-event'(company) {
    if (company.orbital) happen(company);
  },
};

import { type ComponentProps, StrictMode, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { MARS_JOB_OF, type MarsKind } from '../../data/company/mars.ts';
import { newAstronaut } from '../../game/company/astronauts/crew.ts';
import { play, startCompany } from '../../game/company/company.ts';
import { act, type Change } from '../../game/company/engine.ts';
import {
  answerLanding,
  answerVoyage,
  callOf,
  chooseDriver,
  drawRover,
  driveOrder,
  firstMars,
  landingOf,
  leaveEarth,
  orderYard,
  readNews,
  readPicture,
  startDrive,
} from '../../game/company/mars/agency.ts';
import { flyBounce } from '../../game/company/mars/bounce.ts';
import { flyTouch } from '../../game/company/mars/asteroid.ts';
import { driveOn } from '../../game/company/mars/drive.ts';
import { flyMars } from '../../game/company/rocket/mars.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import type { Company } from '../../game/company/state.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import '../styles.css';
import type { RoomTime } from './Beside.tsx';
import { type Films, MarsRoom, type Panel } from './MarsRoom.tsx';
import { marsView } from './view.ts';

/**
 * The Mars room alone, with a company that is made here by the real rules. `see` is one of
 * `start`, `loop`, `swing`, `storm`, `course`, `there`, `told`, `quiet`, `bench`, `yard`, `driver`,
 * `drive`, `wait`, `picture`, `end`, `letter`, `names`. `kind` is what flies, `say` the answers so
 * far, `seed` the dice, `open` a card that is open from the start.
 */
const wish = new URLSearchParams(location.search);
const see = wish.get('see') ?? 'start';
const kind = (wish.get('kind') ?? 'orbiter') as MarsKind;
const said = (wish.get('say') ?? '').split(',').filter(Boolean);
const TEAM = ['ines', 'callum', 'priya', 'emil', 'zofia', 'kenji'];

const listeners = new Set<() => void>();
let company: Company = made(0);
const tell = () => listeners.forEach((one) => one());
const change = (one: Change): boolean => {
  const result = act(company, one);
  if (result.ok) company = result.company;
  else console.info(result.why);
  tell();
  return result.ok;
};
/** Days go by until something asks, or until a day. */
function pass(days: number) {
  // Only the second craft may miss its course. Here the first one can.
  if (see === 'course')
    for (const one of company.mars?.voyages ?? [])
      Object.assign(one, { plan: { ...one.plan, trouble: 'course' } });
  const until = company.day + days;
  while (company.day < until && !callOf(company) && !landingOf(company) && !company.mars?.told)
    company = play(company, company.day + 1);
  tell();
}

function made(more: number): Company {
  const one = startCompany('Mission Horizon', 'normal', Number(wish.get('seed') ?? 3) + more);
  one.chapter = 4;
  one.money = 160;
  one.calendar = [];
  one.day = 2140;
  one.hangar = structuredClone(hangarOf(one));
  one.hangar.jobs = { 'moon-crew': 1 };
  one.astronauts = { crew: TEAM.map((who) => newAstronaut(who, [])), open: null } as never;
  for (const technology of [
    'planet-flybys',
    'deep-space-link',
    'heat-shield',
    'folding-rover-bay',
    'rover-laboratory',
  ])
    one.technologies.push(technology);
  firstMars(one);
  return one;
}

const send = (what: MarsKind, name: string) => {
  change((one) => {
    leaveEarth(one, MARS_JOB_OF[what], name);
    return null;
  });
};
function voyage(what: MarsKind, name: string, answers: readonly string[] = said): void {
  send(what, name);
  for (const answer of answers) {
    pass(500);
    const call = callOf(company);
    const fits = call?.question.options.some(({ key }) => key === answer);
    if (call) change(answerVoyage(call.voyage.id, fits ? answer : call.question.crew));
  }
  pass(500);
}
/** Brings down whatever is there, always as the crew would. */
function down(): void {
  for (let i = 0; i < 12; i++) {
    const one = landingOf(company);
    if (!one) return;
    const { landing } = one;
    const next =
      landing?.by === 'crane'
        ? flyMars(landing.plan, landing.choices).next
        : landing?.by === 'bounce'
          ? flyBounce(landing.plan, landing.choices).next
          : landing?.by === 'touch'
            ? flyTouch(landing.plan, landing.choices).next
            : null;
    change(answerLanding(one.id, next?.crew ?? 'go'));
  }
}
const ROVER = {
  name: 'Biscuit',
  size: 'large',
  wheels: 'soft',
  power: 'sun',
  tools: ['drill', 'camera'],
} as const;

const STATES: Readonly<Record<string, () => void>> = {
  start: () => undefined,
  loop: () => {
    pass(210);
    send('orbiter', 'Lark');
    pass(20);
    send('lander', 'Thistle');
    pass(14);
  },
  swing: () => {
    pass(210);
    voyage(kind, 'Lark', []);
  },
  storm: () => {
    pass(210);
    voyage(kind, 'Lark', ['middle']);
  },
  there: () => {
    pass(210);
    voyage(kind, 'Lark', ['middle', 'sleep']);
  },
  told: () => {
    STATES['there']?.();
    down();
  },
  quiet: () => {
    STATES['told']?.();
    change(readNews());
    pass(4);
  },
  letter: () => {
    STATES['quiet']?.();
    pass(12);
  },
  bench: () => STATES['quiet']?.(),
  yard: () => {
    STATES['quiet']?.();
    change(drawRover(ROVER));
    if (wish.has('days')) {
      change(orderYard());
      pass(Number(wish.get('days')));
    }
  },
  driver: () => {
    STATES['yard']?.();
    change(orderYard());
    pass(80);
    if (wish.has('who')) change(chooseDriver(wish.get('who') ?? ''));
    pass(Number(wish.get('weeks') ?? 0) * 7);
  },
  rover: () => {
    STATES['yard']?.();
    pass(560);
    voyage('rover', 'x', ['middle', 'sleep']);
  },
  ground: () => {
    STATES['rover']?.();
    down();
    change(readNews());
    pass(2);
  },
  names: () => {
    STATES['ground']?.();
    pass(20);
  },
  drive: () => {
    STATES['ground']?.();
    change(startDrive());
    for (const order of said) {
      change(driveOrder(order));
      pass(30);
      change(readPicture());
    }
  },
  wait: () => {
    STATES['drive']?.();
    change(driveOrder(wish.get('order') ?? 'round'));
  },
  picture: () => {
    STATES['wait']?.();
    pass(30);
  },
  end: () => {
    STATES['drive']?.();
    for (let i = 0; i < 30; i++) {
      const drive = company.mars?.drive;
      if (!drive) return;
      const { next } = driveOn(drive.plan, drive.choices);
      if (!next) break;
      change(driveOrder(next.crew));
      pass(30);
      if (wish.has('last') && next.ask === 'drill') break;
      change(readPicture());
    }
  },
};
/** Not every landing goes well. Dice are tried until the rover stands. */
for (let seed = 0; seed < 40; seed++) {
  company = made(seed);
  STATES[see === 'course' ? 'storm' : see]?.();
  const needs = ['ground', 'names', 'drive', 'wait', 'picture', 'end'].includes(see);
  if (!needs || company.mars?.onMars.some(({ kind: one }) => one === 'rover')) break;
}

/** Stands in for a film, so that everything around the films can be tried without them. */
const card = (title: string, buttons: readonly (readonly [string, () => void])[]) => (
  <div className="land-sheet" style={{ position: 'absolute', bottom: 20, left: 20, padding: 20 }}>
    <h1>{title}</h1>
    {buttons.map(([name, go]) => (
      <button key={name} type="button" className="side-button" onClick={go}>
        {name}
      </button>
    ))}
  </div>
);
const landing = ({ voyage: one, onAnswer, onDone }: ComponentProps<Films['Crane']>) => {
  const { landing: its } = one;
  const now =
    its?.by === 'crane'
      ? flyMars(its.plan, its.choices)
      : its?.by === 'bounce'
        ? flyBounce(its.plan, its.choices)
        : its?.by === 'touch'
          ? flyTouch(its.plan, its.choices)
          : null;
  return card(
    `Film: ${now?.next?.ask ?? 'end'}`,
    now?.next
      ? now.next.options.map(({ key }) => [key, () => onAnswer(key)] as const)
      : [['done', onDone]],
  );
};
const films: Films = {
  Swing: ({ onDone }) => card('Film: swing', [['done', onDone]]),
  Orbit: ({ onDone }) => card('Film: orbit', [['done', onDone]]),
  Bounce: landing,
  Crane: landing,
  Touch: landing,
  Drive: ({ leg, onDone }) => (
    <>
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        <path d="M0 0h1600v900H0z" fill="#d8a582" />
        <path d="M0 400l300-90 400 60 500-90 400 100v520H0z" fill="#a9583a" />
        <path d="M0 520q800-70 1600 0v380H0z" fill="#8f4226" />
      </svg>
      {leg !== null && card(`Film: leg ${String(leg)}`, [['done', onDone]])}
    </>
  ),
};

function Page() {
  const now = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => company,
  );
  const [time, setTime] = useState<Omit<RoomTime, 'run'>>({
    running: false,
    held: false,
    speed: 2,
  });
  const view = marsView(now);
  if (!view) return null;
  return (
    <MarsRoom
      view={view}
      accent={liveryOf(now).accent}
      money={now.money}
      time={{
        ...time,
        run: (running, speed) => setTime({ running, held: false, speed: speed ?? time.speed }),
      }}
      films={films}
      photo={() => Promise.resolve(null)}
      act={change}
      why={null}
      waits={wish.has('waits')}
      at={(wish.get('open') as Panel) ?? null}
      onLab={() => console.info('lab')}
      onHome={(then) => then()}
      onClose={() => console.info('close')}
      onBuild={(what) => console.info('build', what)}
    />
  );
}
const root = document.querySelector<HTMLElement>('#root');
if (root) {
  root.className = 'agency';
  Object.assign(root.style, { position: 'fixed', inset: '0' });
  createRoot(root).render(
    <StrictMode>
      <Page />
    </StrictMode>,
  );
}
Object.assign(window, {
  lab: {
    pass,
    change,
    get company() {
      return company;
    },
  },
});

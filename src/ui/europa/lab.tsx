import { type ReactNode, StrictMode, useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { CALLS, EUROPA_JOB_OF, HALVES } from '../../data/company/europa.ts';
import { TECHNOLOGIES } from '../../data/company/technologies.ts';
import { newAstronaut } from '../../game/company/astronauts/crew.ts';
import { play, startCompany } from '../../game/company/company.ts';
import { act, type Change } from '../../game/company/engine.ts';
import {
  answerMina,
  answerShip,
  canDrawShip,
  drawShip,
  europaAsks,
  firstEuropa,
  halfUp,
  moveShip,
  readShip,
  sendShip,
  startDay,
  tourOf,
  wayOf,
} from '../../game/company/europa/agency.ts';
import type { Armour, ShipTool } from '../../game/company/europa/ship.ts';
import { answersTo } from '../../game/company/europa/tour.ts';
import { firstMars } from '../../game/company/mars/agency.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import type { Company } from '../../game/company/state.ts';
import '../styles.css';
import type { RoomTime } from '../mars/Beside.tsx';
import { EuropaRoom } from './EuropaRoom.tsx';
import type { EuropaFilms } from './films/types.ts';
import { europaView } from './view.ts';

/**
 * The room of the ship alone, with a company that is made here by the real rules. `see` is one of
 * `draw`, `build`, `half`, `joins`, `wing`, `ready`, `go`, `way`, `mars`, `earth`, `cold`, `brake`,
 * `stutter`, `there`, `where`, `week`, `away`, `trouble`, `thin`, `power`, `words`, `button`, `over`,
 * `lights` and `help`. `say` are the answers on the way, `dives` how many dives there have been, `do`
 * the weeks between them, `tools` and `armour` the drawing, `seed` the dice, `days` more days that pass,
 * `late` are days after the good one on which it is still there, `nobody` leaves no astronaut for the wing,
 * `told` shows what came of the last answer, `knows` what the lab knows.
 */
const wish = new URLSearchParams(location.search);
const see = wish.get('see') ?? 'draw';
const number = (key: string, or: number) => Number(wish.get(key) ?? or);
const list = (key: string, or: string) => (wish.get(key) ?? or).split(',').filter(Boolean);

const listeners = new Set<() => void>();
let company = made();
const tell = () => {
  for (const one of listeners) one();
};
const change = (one: Change): boolean => {
  const result = act(company, one);
  if (result.ok) company = result.company;
  else console.info(result.why);
  tell();
  return result.ok;
};
const pass = (days: number, stops = true) => {
  for (let i = 0; i < days; i++) {
    if (stops && europaAsks(company)) break;
    company = play(company, company.day + 1);
  }
  tell();
};

function made(): Company {
  const one = startCompany('Mission Horizon', 'normal', number('seed', 3));
  one.chapter = 4;
  one.money = 240;
  one.calendar = [];
  one.day = 2900;
  one.hangar = structuredClone(hangarOf(one));
  one.hangar.jobs = { 'moon-crew': 1 };
  one.astronauts = {
    crew: (wish.has('nobody') ? [] : ['ines', 'callum', 'priya']).map((who) =>
      newAstronaut(who, []),
    ),
    open: null,
  } as never;
  for (const technology of list('knows', 'radiation-vault,ice-radar'))
    one.technologies.push(technology);
  firstMars(one);
  const { mars } = one;
  if (mars) {
    mars.letter = { day: 2950, answer: 0 } as never;
    mars.onMars.push({
      kind: 'rover',
      name: 'Biscuit',
      day: 2400,
      site: 'bank',
      health: 0.7,
    } as never);
  }
  one.day = 3400;
  one.chapter = 5;
  firstEuropa(one);
  return one;
}

const draw = () =>
  change(
    drawShip({
      name: wish.get('name') ?? 'Long Shot',
      armour: number('armour', 1) as Armour,
      tools: list('tools', 'camera,heat') as ShipTool[],
    }),
  );
const up = () =>
  change((one) => {
    for (const half of HALVES) halfUp(one, half);
    return null;
  });
const WAY = ['wing', 'mars', 'earth', 'cold', 'brake', 'stutter'];
/** Goes on until the ship asks this, and answers everything before it. */
function until(ask: string): void {
  const say = list('say', 'walk,line,steer,warm,far,hold');
  for (let i = 0; i < 9000; i++) {
    const { europa } = company;
    if (!europa || europa.stage === 'tour') return;
    for (const key of ['lights', 'help'] as const)
      if (europa.letters[key]?.answer === null) change(answerMina(key, 1));
    if (europa.told) {
      if (wish.has('told') && WAY.indexOf(europa.told) === WAY.indexOf(ask) - 1) return;
      change(readShip());
    } else if (europa.call === ask) return;
    else if (europa.call === 'go') change(sendShip());
    else if (europa.call) {
      const next = wayOf(company)?.next;
      const key = say[WAY.indexOf(europa.call)];
      change(
        answerShip(next?.options.some((one) => one.key === key) && key ? key : (next?.crew ?? '')),
      );
    } else pass(1);
  }
}
/** Goes round Jupiter until it asks this, after so many dives. */
function round(ask: string): void {
  until('');
  if (ask === 'there') return;
  change(readShip());
  const weeks = list('do', 'send,aim,send,rest,send');
  const dives = number('dives', ask === 'where' || ask === 'week' || ask === 'away' ? 2 : 30);
  const last = ['thin', 'power', 'words', 'button', 'over'].includes(ask);
  for (let i = 0; i < 200; i++) {
    const tour = tourOf(company);
    if (!tour?.next) return;
    if (company.europa?.tour?.until !== null) {
      if (ask === 'away' && tour.dives.length >= dives) {
        company = play(company, company.day + number('days', 4));
        return;
      }
      pass(1, false);
      continue;
    }
    if (tour.next.ask === ask && (last || tour.dives.length >= (ask === 'trouble' ? 0 : dives)))
      return;
    const all = answersTo(tour.next);
    const key =
      tour.next.ask === 'where' && last && tour.next.enough && tour.dives.length >= dives
        ? 'last'
        : tour.next.ask === 'week'
          ? weeks[(tour.dives.length - 1) % weeks.length]
          : tour.next.ask === 'trouble'
            ? (wish.get('brave') ?? tour.next.crew)
            : all[i % Math.min(3, all.length)];
    change(moveShip(key && all.includes(key) ? key : (all[0] ?? '')));
  }
}
function letter(key: 'lights' | 'help') {
  until('earth');
  if (key === 'help') until('brake');
  const { europa } = company;
  if (!europa) return;
  // Back to the day on which she writes.
  const start = startDay(company);
  company = structuredClone(company);
  if (!company.europa) return;
  company.day = (europa.left ?? start) + CALLS[key];
  company.europa.call = null;
  company.europa.letters = { [key]: { day: company.day, answer: null } };
}

const STATES: Readonly<Record<string, () => void>> = {
  draw: () => undefined,
  build: () => void draw(),
  half: () => {
    draw();
    change((one) => {
      halfUp(one, 'tank');
      const { hangar } = one;
      if (wish.has('rocket') && hangar)
        hangar.rocket = { job: EUROPA_JOB_OF.ship, stage: wish.get('rocket') } as never;
      return null;
    });
  },
  joins: () => {
    draw();
    up();
  },
  ready: () => {
    draw();
    up();
    until('wing');
    change(answerShip('walk'));
    change(readShip());
    pass(number('days', 1));
  },
  way: () => {
    draw();
    up();
    until('mars');
    change(answerShip('line'));
    change(readShip());
    pass(number('days', 300));
  },
  lights: () => {
    draw();
    up();
    letter('lights');
  },
  help: () => {
    draw();
    up();
    letter('help');
  },
};
if (see in STATES) STATES[see]?.();
else {
  draw();
  // The other half comes too late for the good day.
  if (wish.has('late')) pass(Math.max(0, startDay(company) - company.day + number('late', 9) - 5));
  up();
  if (['go', ...WAY].includes(see)) until(see);
  else round(see);
  if (see === 'over') {
    for (const key of ['thanks', 'mina']) change(moveShip(key));
  }
}

/** Stands in for a film, so that everything around the films can be tried without them. */
const card = (title: string, buttons: readonly (readonly [string, () => void])[]): ReactNode => (
  <div className="land-sheet" style={{ position: 'absolute', bottom: 20, left: 20, padding: 20 }}>
    <h1>{title}</h1>
    {buttons.map(([name, go]) => (
      <button key={name} type="button" className="side-button film-button" onClick={go}>
        {name}
      </button>
    ))}
  </div>
);
const films: EuropaFilms = {
  Meet: ({ onDone }) => card('Film: meet', [['done', onDone]]),
  Wing: ({ answer, well, walker, onDone }) =>
    card(`Film: wing ${answer} ${String(well)} ${String(walker)}`, [['done', onDone]]),
  Leave: ({ onDone }) => card('Film: leave', [['done', onDone]]),
  MarsPass: ({ near, roverSees, rover, onDone }) =>
    card(`Film: Mars ${String(near)} ${String(roverSees)} ${rover}`, [['done', onDone]]),
  Home: ({ lights, well, buildings, onDone }) =>
    card(`Film: home ${String(lights)} ${String(well)} ${String(buildings)}`, [['done', onDone]]),
  Brake: ({ near, question, answer, onAnswer, onDone }) =>
    card(
      `Film: brake ${String(near)} ${question?.sign ?? ''} ${answer ? `${answer.key} ${String(answer.well)}` : ''}`,
      question ? question.options.map(({ key }) => [key, () => onAnswer(key)]) : [['done', onDone]],
    ),
  Dive: ({ number: n, place, low, risk, health, question, dive, onAnswer, onDone }) =>
    card(
      `Film: dive ${String(n)} ${place} ${String(low)} ${risk.toFixed(2)} ${health.toFixed(2)} ${dive ? `+${dive.found.toFixed(1)}` : (question?.trouble ?? '')}`,
      question
        ? [
            ['brave', () => onAnswer('brave')],
            ['safe', () => onAnswer('safe')],
          ]
        : [['done', onDone]],
    ),
  LastDive: ({ last, onDone }) =>
    card(`Film: last dive ${last.place} ${last.sharp.toFixed(2)}`, [['done', onDone]]),
  Goodbye: ({ words, hand, age, onDone }) =>
    card(`Film: goodbye ${words} ${hand} ${String(age)}`, [['done', onDone]]),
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
  const [doze, setDoze] = useState(wish.has('doze'));
  const { stage } = now.europa ?? {};
  // The same speeds as in the store.
  const speed =
    stage === 'tour' ? 9 : doze && stage !== 'over' ? 45 : time.running ? time.speed : 0;
  const stands = wish.has('still') || europaAsks(now);
  useEffect(() => {
    if (!speed || stands) return undefined;
    const timer = setInterval(() => pass(1), 1000 / speed);
    return () => clearInterval(timer);
  }, [speed, stands]);
  const view = europaView(now);
  if (!view) return null;
  return (
    <EuropaRoom
      view={view}
      money={now.money}
      time={{
        ...time,
        run: (running, fast) => setTime({ running, held: false, speed: fast ?? time.speed }),
      }}
      films={films}
      doze={doze}
      onDoze={setDoze}
      act={change}
      why={null}
      waits={wish.has('waits')}
      at={(wish.get('open') as 'album') ?? null}
      onHome={(then) => then()}
      onClose={() => console.info('close')}
      onMars={() => console.info('mars')}
      onLab={() => {
        // The lab and the hall are not here, so the years in them pass at once.
        change((one) => {
          for (const key of Object.keys(TECHNOLOGIES))
            if (!one.technologies.includes(key)) one.technologies.push(key);
          return null;
        });
        if (!europaView(company)?.halves.some(({ state }) => state === 'open')) up();
      }}
      onBuild={(half) => {
        console.info('build', half, canDrawShip(company));
        change((one) => {
          halfUp(one, half);
          return null;
        });
      }}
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
    answerMina,
    get company() {
      return company;
    },
  },
});

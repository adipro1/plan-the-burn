import { type ReactNode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { startCompany } from '../../../game/company/company.ts';
import type { Armour, ShipDesign, ShipTool } from '../../../game/company/europa/ship.ts';
import {
  type LastHand,
  type LastWords,
  PLACES,
  PLACE_KEYS,
  type Place,
  type PlaceKind,
  type TourPlan,
  type Trouble,
  flyTour,
  isPlace,
  planTour,
  riskAt,
} from '../../../game/company/europa/tour.ts';
import { Planet } from '../../../render/land/Planet.ts';
import { createRandom } from '../../../sim/rng.ts';
import { useAgency } from '../../../state/agencyStore.ts';
import '../../styles.css';
import { labPage } from '../../mars/films/labPage.ts';
import { Dive } from './Dive.tsx';
import { Goodbye } from './Goodbye.tsx';
import { LastDive } from './LastDive.tsx';
import type { WayStage } from './wayStage.ts';

/**
 * A page for looking at the films at the ice alone. No game is needed, and nothing is saved.
 *   ?film=dive | last | goodbye
 *   all      &name=  &armour=0..2  &tools=camera,dust
 *   dive     &place=conamara (or &kind=crack | broken | plain)  &low  &health=0.8  &lost
 *            &trouble=blind | off | hot | restart  &seems=bad | fine  &bad (the brave answer fails)
 *            &old (finds of the dive before are still on board)
 *            &number=2 (the same place looks different on another dive)
 *            &say=brave | safe (without it the film asks)
 *   last     &place=  &ice=6.4  &sharp=1  &broke  &health=
 *   goodbye  &words=thanks | sleep | hello  &hand=mina | me  &age=17
 *   &at=seconds stops there. window.lab.at(second) goes to another moment, lab.time() measures.
 */
const wish = new URLSearchParams(location.search);
const film = wish.get('film') ?? 'dive';
const page = labPage();
// None of these films shows the Earth, so it is not loaded.
const planet = new Planet(page.stage.space.noise, { latitude: 40, longitude: 10 });
const stage: WayStage = {
  space: { ...page.stage.space, planet },
  host: (ready) => page.stage.host(ready),
};
const design: ShipDesign = {
  name: wish.get('name') ?? 'Lantern',
  armour: Number(wish.get('armour') ?? 1) as Armour,
  tools: (wish.get('tools') ?? 'camera,compass').split(',') as ShipTool[],
};
useAgency.setState({ company: startCompany('Mission Horizon', 'normal', 1) });

const kind = (wish.get('kind') ?? 'crack') as PlaceKind;
const wanted = wish.get('place');
const place: Place = isPlace(wanted)
  ? wanted
  : (PLACE_KEYS.find((key) => PLACES[key].kind === kind) ?? 'conamara');
const health = Number(wish.get('health') ?? 0.8);
const number = (key: string, otherwise: number) => Number(wish.get(key) ?? otherwise);

/** A real tour whose next dive is the one that is wished. The rules say what comes of it. */
function tour() {
  const low = wish.has('low');
  const trouble = wish.get('trouble') as Trouble | null;
  const plan = planTour(createRandom(11), design, { rounds: 9, health });
  const calm = {
    dose: 0.5,
    luck: 0.6,
    memory: 0.999,
    trouble: null,
    bad: false,
    seems: 'fine',
  } as const;
  const wished: TourPlan = {
    ...plan,
    health: health + 0.11,
    all: [
      { ...calm, offers: ['dyfed'] },
      {
        ...calm,
        offers: [place],
        memory: wish.has('lost') ? 0 : 0.999,
        trouble,
        bad: wish.has('bad'),
        seems: wish.get('seems') === 'bad' ? 'bad' : 'fine',
      },
      ...plan.all.slice(2),
    ],
  };
  const before = ['dyfed', low ? 'aim' : wish.has('old') ? 'rest' : 'send', place];
  return (moves: readonly string[]) => flyTour(wished, [...before, ...moves]);
}

const done = () => {
  document.title = 'done';
};
function OneDive() {
  const [fly] = useState(tour);
  const say = wish.get('say');
  const [moves, setMoves] = useState<readonly string[]>(say ? [say] : []);
  const state = fly(moves);
  const { next } = state;
  // Whatever was before has sent everything home.
  const earlier = Array.from({ length: Math.max(0, number('number', 2) - 2) }, () => state.dives[0])
    .filter((one) => one !== undefined)
    .map((one) => ({ ...one, week: 'send' as const }));
  return (
    <Dive
      stage={stage}
      design={design}
      number={number('number', 2)}
      place={place}
      low={wish.has('low')}
      health={health}
      risk={riskAt(health)}
      question={next?.ask === 'trouble' ? next : null}
      dive={next?.ask === 'trouble' ? null : (state.dives[1] ?? null)}
      dives={[...earlier, ...state.dives]}
      onAnswer={(key) => setMoves([key])}
      onDone={done}
    />
  );
}
const FILMS: Readonly<Record<string, () => ReactNode>> = {
  dive: () => <OneDive />,
  last: () => (
    <LastDive
      stage={stage}
      design={design}
      health={health}
      last={{
        place,
        ice: number('ice', 6.4),
        sharp: number('sharp', wish.has('broke') ? 0.35 : 1),
        power: 'all',
        broke: wish.has('broke'),
        found: 20,
      }}
      onDone={done}
    />
  ),
  goodbye: () => (
    <Goodbye
      stage={stage}
      design={design}
      words={(wish.get('words') ?? 'thanks') as LastWords}
      hand={(wish.get('hand') ?? 'mina') as LastHand}
      age={number('age', 17)}
      onDone={done}
    />
  ),
};

const lab = {
  ...page,
  ready: false,
  /** Stops the film at a second. */
  at(seconds: number): void {
    const { reel } = (page.room() ?? {}) as { reel?: { show(seconds: number): void } };
    page.stop();
    reel?.show(seconds);
    page.draw(0);
  },
};
Object.assign(window, { lab });
const root = document.querySelector('#root');
const made = FILMS[film];
if (root && made)
  createRoot(root).render(
    <div className="agency" style={{ position: 'fixed', inset: 0 }}>
      {made()}
    </div>,
  );
requestAnimationFrame(function wait() {
  if (!page.room()) {
    requestAnimationFrame(wait);
    return;
  }
  lab.ready = true;
  const at = wish.get('at');
  if (at !== null) lab.at(Number(at));
});

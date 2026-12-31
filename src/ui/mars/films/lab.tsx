import { createRoot } from 'react-dom/client';
import type { MarsKind } from '../../../data/company/mars.ts';
import { startCompany } from '../../../game/company/company.ts';
import { endBounce, planBounce } from '../../../game/company/mars/bounce.ts';
import type { Voyage } from '../../../game/company/mars/state.ts';
import { flyVoyage, planVoyage } from '../../../game/company/mars/voyage.ts';
import { type MarsChoice, planMars } from '../../../game/company/rocket/mars.ts';
import { createRandom } from '../../../sim/rng.ts';
import { useAgency } from '../../../state/agencyStore.ts';
import '../../styles.css';
import ArriveFilm from './ArriveFilm.tsx';
import BounceFilm from './BounceFilm.tsx';
import LandingFilm from './LandingFilm.tsx';
import SwingFilm from './SwingFilm.tsx';
import { labPage } from './labPage.ts';

/**
 * A page for looking at the films of Mars alone. No game is needed and nothing is saved.
 *   ?film=swing | arrive | bounce | land  &seed=  &kind=orbiter | lander | rover | small-rover
 *   &say=low,sleep (answers so far)  &late= (days after the best one)
 *   &end=torn (looks for a landing on bags that ends like this)
 * For pictures, window.lab.go(second) stops at a moment, and lab.time() measures one picture.
 */
const wish = new URLSearchParams(location.search);
const film = wish.get('film') ?? 'swing';
const said = (wish.get('say') ?? '').split(',').filter(Boolean);
const kind = (wish.get('kind') ?? 'orbiter') as MarsKind;
const dice = createRandom(Number(wish.get('seed') ?? 1) * 7919);
const page = labPage();

const plan = planVoyage(dice, kind, Number(wish.get('late') ?? 0), 'storm');
const flown = flyVoyage(plan, ['middle', 'sleep']);
const voyage: Voyage = {
  id: 1,
  kind,
  name: 'Lark',
  left: 100,
  swings: 130,
  arrives: 340,
  plan,
  choices: ['middle', 'sleep'],
  call: null,
  fuel: flown.fuel,
  health: flown.health,
  stage: 'there',
};
/** The first landing on bags that ends as it is wished. */
function bags() {
  const wanted = wish.get('end');
  for (let seed = Number(wish.get('seed') ?? 1); ; seed++) {
    const one = planBounce(createRandom(seed * 7919), kind === 'small-rover');
    if (!wanted || endBounce(one, said).story === wanted) return one;
  }
}
const landing: Voyage['landing'] =
  film === 'land'
    ? { by: 'crane', plan: planMars(dice), choices: said as MarsChoice[] }
    : { by: 'bounce', plan: bags(), choices: said };
const lands: Voyage = { ...voyage, landing };
// Nothing here is saved. The films only want to know who speaks, and in which colours.
useAgency.setState({ company: startCompany('Mission Horizon', 'normal', 1) });

interface Watched {
  readonly reel?: {
    show(seconds: number): void;
    find(key: string): { start: number; lasts: number } | null;
    seconds: number;
  };
  /** The large landing keeps its own time. */
  show?(seconds: number): void;
  readonly film?: {
    readonly beats?: readonly { key: string; start: number; lasts: number }[];
  } | null;
}
Object.assign(window, {
  lab: {
    ...page,
    voyage,
    /** Stops the film at a share of a view, or at a second. */
    go(at: string | number, share = 0): boolean {
      const room = (page.room() ?? {}) as Watched;
      const { reel, film: large } = room;
      const found = (key: string) =>
        reel ? reel.find(key) : large?.beats?.find((one) => one.key === key);
      const shot = typeof at === 'string' ? found(at) : { start: at, lasts: 0 };
      if (!shot) return false;
      page.stop();
      const second = shot.start + shot.lasts * share;
      if (reel) reel.show(second);
      else room.show?.(second);
      page.draw(0);
      return true;
    },
  },
});

const done = () => {
  document.title = 'done';
};
const root = document.querySelector('#root');
if (root)
  createRoot(root).render(
    <div className="agency" style={{ position: 'fixed', inset: 0 }}>
      {film === 'swing' && (
        <SwingFilm stage={page.stage} voyage={voyage} choice={said[0] ?? 'low'} onDone={done} />
      )}
      {film === 'bounce' && (
        <BounceFilm stage={page.stage} voyage={lands} onAnswer={() => undefined} onDone={done} />
      )}
      {film === 'land' && (
        <LandingFilm stage={page.stage} voyage={lands} onAnswer={() => undefined} onDone={done} />
      )}
      {film === 'arrive' && <ArriveFilm stage={page.stage} voyage={voyage} onDone={done} />}
    </div>,
  );

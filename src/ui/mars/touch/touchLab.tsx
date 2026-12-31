import { createRoot } from 'react-dom/client';
import { startCompany } from '../../../game/company/company.ts';
import { endTouch, planTouch } from '../../../game/company/mars/asteroid.ts';
import type { Voyage } from '../../../game/company/mars/state.ts';
import { flyVoyage, planVoyage } from '../../../game/company/mars/voyage.ts';
import type { TouchScene } from '../../../render/mars/asteroid/TouchScene.ts';
import { createRandom } from '../../../sim/rng.ts';
import { useAgency } from '../../../state/agencyStore.ts';
import { labPage } from '../films/labPage.ts';
import TouchFilm from './TouchFilm.tsx';

/**
 * The visit to an asteroid alone. Nothing is saved.
 *   ?say=pond,firm,short (answers so far)  &seed=  &end=sank (looks for a visit that ends like this)
 * window.lab.go('touch', 0.5) stops at a share of a view, and lab.time() measures one picture.
 */
export function touchLab(wish: URLSearchParams): void {
  document.querySelector('main')?.remove();
  const root = document.createElement('div');
  document.body.append(root);
  const page = labPage();
  const said = (wish.get('say') ?? '').split(',').filter(Boolean);
  const wanted = wish.get('end');
  let seed = Number(wish.get('seed') ?? 1);
  const make = () => planTouch(createRandom(seed * 7919), 0.7);
  if (wanted) for (; seed < 5000; seed++) if (endTouch(make(), said).story === wanted) break;
  const plan = planVoyage(createRandom(5), 'asteroid', 0, 'storm');
  const { fuel, health } = flyVoyage(plan, ['middle', 'sleep']);
  const voyage: Voyage = {
    id: 1,
    kind: 'asteroid',
    name: 'Crumb',
    left: 100,
    swings: 130,
    arrives: 340,
    plan,
    choices: ['middle', 'sleep'],
    call: null,
    fuel,
    health,
    stage: 'there',
    landing: { by: 'touch', plan: make(), choices: said },
  };
  // Nothing here is saved. The film only wants to know who speaks, and in which colours.
  useAgency.setState({ company: startCompany('Mission Horizon', 'normal', 1) });
  const go = (key: string, share = 0): boolean => {
    const { reel } = page.room() as TouchScene;
    const view = reel.find(key as never);
    if (!view) return false;
    page.stop();
    reel.show(view.start + view.lasts * share);
    page.draw(0);
    return true;
  };
  Object.assign(window, { lab: { ...page, voyage, go } });
  createRoot(root).render(
    <div className="agency" style={{ position: 'fixed', inset: 0 }}>
      <TouchFilm
        stage={page.stage}
        voyage={voyage}
        onAnswer={() => undefined}
        onDone={() => (document.title = 'done')}
      />
    </div>,
  );
}

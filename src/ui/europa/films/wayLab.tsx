import { type ReactNode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { startCompany } from '../../../game/company/company.ts';
import type { Armour, ShipDesign, ShipTool } from '../../../game/company/europa/ship.ts';
import type { WayAnswer, WayQuestion } from '../../../game/company/europa/voyage.ts';
import { Look } from '../../../render/europa/way/Look.ts';
import { wayKit } from '../../../render/europa/way/WayFilm.ts';
import { Planet } from '../../../render/land/Planet.ts';
import { liveryOf } from '../../../render/rocket/livery.ts';
import { useAgency } from '../../../state/agencyStore.ts';
import '../../styles.css';
import { labPage } from '../../mars/films/labPage.ts';
import Brake from './Brake.tsx';
import Home from './Home.tsx';
import Leave from './Leave.tsx';
import MarsPass from './MarsPass.tsx';
import Meet from './Meet.tsx';
import Wing from './Wing.tsx';
import type { WayStage } from './wayStage.ts';

/**
 * A page for looking at the films of the way to Jupiter alone. No game is needed, nothing is saved.
 *   ?film=ship | jupiter | meet | wing | leave | mars | home | brake
 *   all      &name=  &armour=0..2  &tools=camera,dust    ship  &wing=0..1  &tank  &antenna=0
 *   wing     &answer=walk | shake  &well=0  &walker=key of an astronaut
 *   mars     &near  &sees  &rover=name
 *   home     &lights=0 | 1 | none  &well=0  &buildings=9
 *   brake    &near  &sign=even | rough  &answer=hold | again  &well=0  (without answer it asks)
 *   &at=seconds stops there. window.lab.at(second) goes to another moment, lab.time() measures.
 */
const wish = new URLSearchParams(location.search);
const film = wish.get('film') ?? 'ship';
const agency = 'Mission Horizon';
const page = labPage();
const planet = new Planet(page.stage.space.noise, { latitude: 40, longitude: 10 });
planet.width = Math.round(innerWidth * 0.6);
planet.height = Math.round(innerHeight * 0.6);
await planet.load();
const stage: WayStage = {
  space: { ...page.stage.space, planet },
  host: (ready) => page.stage.host(ready),
};
const design: ShipDesign = {
  name: wish.get('name') ?? 'Lantern',
  armour: Number(wish.get('armour') ?? 1) as Armour,
  tools: (wish.get('tools') ?? 'camera,compass').split(',') as ShipTool[],
};
// Nothing here is saved. The films only want to know who speaks, and in which colours.
useAgency.setState({ company: startCompany(agency, 'normal', 1) });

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

const done = () => {
  document.title = 'done';
};
/** Stands in for the rules: both answers cost what the address says. */
function LabBrake() {
  const well = wish.get('well') !== '0';
  const said = (key: string): WayAnswer => ({ key, well, dives: well ? 0.6 : 2.4, health: 0 });
  const given = wish.get('answer');
  const [answer, setAnswer] = useState(given === null ? null : said(given));
  const sign = wish.get('sign') ?? 'even';
  const question: WayQuestion = {
    ask: 'stutter',
    sign,
    crew: sign === 'even' ? 'hold' : 'again',
    options: [
      { key: 'again', dives: 1 },
      { key: 'hold', dives: 0.2, worst: 2.5 },
    ],
  };
  return (
    <Brake
      stage={stage}
      design={design}
      onDone={done}
      near={wish.has('near')}
      question={answer ? null : question}
      answer={answer}
      onAnswer={(key) => setAnswer(said(key))}
    />
  );
}
const FILMS: Readonly<Record<string, () => ReactNode>> = {
  meet: () => <Meet stage={stage} design={design} onDone={done} />,
  wing: () => (
    <Wing
      stage={stage}
      design={design}
      onDone={done}
      answer={wish.get('answer') === 'shake' ? 'shake' : 'walk'}
      well={wish.get('well') !== '0'}
      walker={wish.get('walker')}
    />
  ),
  leave: () => <Leave stage={stage} design={design} onDone={done} />,
  brake: () => <LabBrake />,
  home: () => (
    <Home
      stage={stage}
      design={design}
      onDone={done}
      lights={wish.get('lights') === 'none' ? null : wish.get('lights') === '1' ? 1 : 0}
      well={wish.get('well') !== '0'}
      agency={agency}
      buildings={Number(wish.get('buildings') ?? 9)}
    />
  ),
  mars: () => (
    <MarsPass
      stage={stage}
      design={design}
      onDone={done}
      near={wish.has('near')}
      roverSees={wish.has('sees')}
      rover={wish.get('rover') ?? 'Pebble'}
    />
  ),
};
const made = FILMS[film];
const root = document.querySelector('#root');
if (made && root)
  createRoot(root).render(
    <div className="agency" style={{ position: 'fixed', inset: 0 }}>
      {made()}
    </div>,
  );
else
  void stage.host(async (gl) => {
    const kit = await wayKit(gl, stage.space, liveryOf({ name: agency }), design);
    return new Look(kit, film, {
      tank: wish.has('tank'),
      wing: Number(wish.get('wing') ?? 1),
      antenna: wish.get('antenna') !== '0',
    });
  });

requestAnimationFrame(function wait() {
  if (!page.room()) {
    requestAnimationFrame(wait);
    return;
  }
  lab.ready = true;
  const at = wish.get('at');
  if (at !== null && made) lab.at(Number(at));
});

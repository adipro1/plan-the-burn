import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { corpsOf, newAstronaut } from '../../game/company/astronauts/crew.ts';
import { startCompany } from '../../game/company/company.ts';
import {
  type CapsuleDesign,
  FIRST_CAPSULE,
  escapeFlight,
} from '../../game/company/rocket/capsule.ts';
import { type CrewPlan, type Lift, planOfCompany } from '../../game/company/rocket/crewFlight.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import type { Company } from '../../game/company/state.ts';
import { LandStage } from '../../render/land/LandStage.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { createRandom } from '../../sim/rng.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { useLand } from '../../state/landStore.ts';
import CapsuleWorkshop from '../rocket/CapsuleWorkshop.tsx';
import { crewScene } from './crewScene.ts';
import '../styles.css';
import '../workshop/workshop.css';
import '../rocket/rocket.css';

/**
 * The crew capsule and its flights without the game around them. `view=room` shows where the capsule
 * is put together. Everything about it can be said in the address: `seats`, `air`, `shield`,
 * `windows`, `escape=no`, `spare=no`.
 */
const asked = new URLSearchParams(location.search);
const number = (key: string, otherwise: number) => Number(asked.get(key) ?? otherwise);
const design: CapsuleDesign = {
  ...FIRST_CAPSULE,
  seats: number('seats', 1) === 3 ? 3 : 1,
  air: number('air', FIRST_CAPSULE.air),
  shield: number('shield', FIRST_CAPSULE.shield),
  windows: number('windows', FIRST_CAPSULE.windows),
  escape: asked.get('escape') !== 'no',
  spare: asked.get('spare') !== 'no',
};

function Room() {
  const [over, setOver] = useState(false);
  if (over) return null;
  return (
    <CapsuleWorkshop
      carries={number('carries', 1500)}
      onDone={() => setOver(true)}
      onTry={() => setOver(true)}
    />
  );
}

const ROCKET: RocketPlan = {
  stages: [
    { engine: 'heron', count: 3, width: 'medium', tank: 8 },
    { engine: 'swift-long', count: 1, width: 'medium', tank: 3 },
  ],
  booster: null,
  fins: false,
  nose: 'medium-fairing',
};
const people = (asked.get('crew') ?? 'ines').split(',').filter((one) => one !== 'nobody');
const LIFTS: Readonly<Record<string, Lift>> = {
  orbit: { how: 'orbit' },
  pad: { how: 'low', height: 24, speed: 0, climb: Math.PI / 2 },
  low: { how: 'low', height: 4200, speed: 260, climb: 1.2 },
  middle: { how: 'low', height: 24_000, speed: 900, climb: 0.9 },
  high: { how: 'high', height: 110_000, speed: 4200, climb: 0.2 },
};
/** The plan of a flight, as the launch would make it, with whatever the address says instead. */
function planned(company: Company): CrewPlan {
  const dice = createRandom(number('seed', 1));
  const plan = planOfCompany(
    company,
    asked.get('job') ?? '',
    people,
    LIFTS[asked.get('lift') ?? 'orbit'] ?? { how: 'orbit' },
    dice,
  );
  return {
    ...plan,
    days: number('days', plan.days),
    waits: number('waits', plan.waits),
    shield: number('holds', plan.shield),
    tied: asked.has('tied') || plan.tied,
    late: asked.has('late') || plan.late,
    mortal: asked.get('mortal') !== 'no',
    trouble: (asked.get('trouble') as CrewPlan['trouble'] | null) ?? plan.trouble,
    tries: [number('try1', plan.tries[0]), number('try2', plan.tries[1])],
  };
}

const canvas = document.querySelector('canvas');
const root = document.querySelector('#root');
if (canvas && root) {
  const stage = new LandStage(canvas);
  const lab: Record<string, unknown> = { stage, design };
  Object.assign(window, { lab });
  await stage.load();
  const view = asked.get('view') ?? 'room';
  useLand.setState({ loaded: true, dark: false });
  const company = startCompany('Aurora', 'normal', 1);
  company.capsule = { design, dummy: [], escape: [] };
  company.astronauts = { ...corpsOf(company), crew: people.map((one) => newAstronaut(one, [])) };
  useAgency.setState({ company, title: null });
  if (view !== 'room') {
    const pad = await stage.pad();
    pad?.show({ level: 2, stage: 0 });
    pad?.showRocket({ plan: ROCKET, livery: liveryOf(company), stage: 'pad', share: 1 });
  }
  if (view === 'film') {
    // Only the pictures. `part` is the morning, the flight or the test.
    const film = await crewScene(stage, design, people);
    const plan = planned(company);
    lab['plan'] = plan;
    const part = asked.get('part') ?? 'flight';
    const calls = asked.get('calls')?.split(',') ?? [];
    if (part === 'morning') film.startMorning();
    else if (part === 'test') film.startTest(escapeFlight({ design, late: asked.has('late') }));
    else film.start(plan, calls);
    film.frozen = true;
    await stage.host(async () => film);
    lab['beats'] = film.film?.beats.map(({ key }) => key);
    lab['at'] = (key: string, share: number) => {
      const beat = film.film?.beats.find((one) => one.key === key);
      if (beat) film.show(beat.start + beat.lasts * share);
      return beat ? key : film.film?.beats.map((one) => one.key).join(' ');
    };
    lab['film'] = film;
  }
  lab['ready'] = true;
  createRoot(root).render(<StrictMode>{view === 'room' && <Room />}</StrictMode>);
}

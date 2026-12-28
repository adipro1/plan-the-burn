import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { corpsOf, newAstronaut } from '../../game/company/astronauts/crew.ts';
import { startCompany } from '../../game/company/company.ts';
import {
  type CapsuleDesign,
  FIRST_CAPSULE,
  capsuleMass,
  escapeFlight,
} from '../../game/company/rocket/capsule.ts';
import {
  type CrewPlan,
  type Lift,
  endCrew,
  planOfCompany,
} from '../../game/company/rocket/crewFlight.ts';
import { type RocketPlan, bodyOf, goalOf } from '../../game/company/rocket/design.ts';
import type { RocketReport } from '../../game/company/rocket/hangar.ts';
import { SAMPLES } from '../../game/company/rocket/samples.ts';
import type { Company } from '../../game/company/state.ts';
import { LandStage } from '../../render/land/LandStage.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { createRandom } from '../../sim/rng.ts';
import { planLean } from '../../sim/rocketSearch.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { ownNow, useLand } from '../../state/landStore.ts';
import CapsuleCrew from '../rocket/CapsuleCrew.tsx';
import CapsuleWorkshop from '../rocket/CapsuleWorkshop.tsx';
import { CabinPicture, OwnCrew, OwnEscapeTest, OwnMorning } from './OwnCrew.tsx';
import { OwnNumbers } from './OwnNumbers.tsx';
import { crewScene } from './crewScene.ts';
import '../styles.css';
import '../workshop/workshop.css';
import '../rocket/rocket.css';

/**
 * The crew capsule and its flights without the game around them. `view=room` shows where the capsule
 * is put together, `choose` who flies, `morning`, `flight` and `test` the films with their words, and
 * `film` only one still picture of them. Everything about it can be said in the address: `seats`, `air`, `shield`,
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

// What people really fly on: only the large one carries a capsule into orbit.
const ROCKET = (SAMPLES.find(({ key }) => key === 'large') ?? SAMPLES[0])?.plan as RocketPlan;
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
  const wanted = asked.get('trouble');
  const roll = (seed: number) =>
    planOfCompany(
      company,
      asked.get('job') ?? '',
      people,
      LIFTS[asked.get('lift') ?? 'orbit'] ?? { how: 'orbit' },
      createRandom(seed),
    );
  // What everybody can do belongs to the trouble, so the dice are thrown until it is the asked one.
  let seed = number('seed', 1);
  let plan = roll(seed);
  if (wanted) for (let i = 0; plan.trouble !== wanted && i < 200; i++) plan = roll(++seed);
  return {
    ...plan,
    days: number('days', plan.days),
    waits: number('waits', plan.waits),
    shield: number('holds', plan.shield),
    tied: asked.has('tied') || plan.tied,
    late: asked.has('late') || plan.late,
    mortal: asked.get('mortal') !== 'no',
    tries: [number('try1', plan.tries[0]), number('try2', plan.tries[1])],
  };
}

/** Everything with its words and buttons, one `view` after the other. */
function Views({ view, stage, plan }: { view: string; stage: LandStage; plan: CrewPlan }) {
  const [over, setOver] = useState('');
  const [choices, setChoices] = useState<readonly string[]>(asked.get('calls')?.split(',') ?? []);
  const done = () => setOver(JSON.stringify(endCrew(plan, choices), null, 2));
  if (over) return <pre className="relative p-8 text-sm">{over}</pre>;
  if (view === 'room') return <Room />;
  if (view === 'choose')
    return <CapsuleCrew job={asked.get('job') ?? 'first-human'} onGo={done} onBack={done} />;
  if (view === 'cabin') return <CabinPicture crew={people} />;
  if (view === 'climb')
    return (
      <>
        <CabinPicture crew={people} />
        <OwnNumbers stage={stage} />
      </>
    );
  if (view === 'morning')
    return <OwnMorning stage={stage} design={design} crew={people} onDone={done} />;
  if (view === 'test')
    return <OwnEscapeTest stage={stage} design={design} late={asked.has('late')} onDone={done} />;
  if (view === 'flight')
    return (
      <OwnCrew
        report={{ phase: { kind: 'crew', plan, choices, end: null } }}
        stage={stage}
        onAnswer={(choice) => setChoices((old) => [...old, choice])}
        onDone={done}
      />
    );
  return null;
}

const canvas = document.querySelector('canvas');
const root = document.querySelector('#root');
if (canvas && root) {
  const stage = new LandStage(canvas);
  const lab: Record<string, unknown> = { stage, design };
  Object.assign(window, { lab });
  await stage.load();
  await stage.whole();
  const view = asked.get('view') ?? 'room';
  useLand.setState({ loaded: true, dark: false });
  const company = startCompany('Aurora', 'normal', 1);
  company.capsule = { design, dummy: [], escape: [] };
  company.astronauts = {
    ...corpsOf(company),
    crew: people.map((one, i) => ({
      ...newAstronaut(one, []),
      tests: i % 2,
      tired: 0.1 + i * 0.13,
    })),
  };
  useAgency.setState({ company, title: null });
  if (view !== 'room' && view !== 'choose') {
    const pad = await stage.pad();
    pad?.show({ level: 2, stage: 0 });
    pad?.showRocket({
      plan: ROCKET,
      livery: liveryOf(company),
      stage: 'pad',
      share: 1,
      capsule: design,
    });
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
    await stage.host(async (gl, screen) => {
      if (asked.has('warm')) await film.rehearse(gl, screen);
      return film;
    });
    lab['beats'] = film.film?.beats.map(({ key }) => key);
    lab['at'] = (key: string, share: number) => {
      const beat = film.film?.beats.find((one) => one.key === key);
      if (beat) film.show(beat.start + beat.lasts * share);
      return beat ? key : film.film?.beats.map((one) => one.key).join(' ');
    };
    lab['film'] = film;
  }
  if (view === 'climb') {
    // The way up with the capsule in the place of the nose, and the small picture from inside.
    const payload = capsuleMass(design);
    const { lean } = planLean(bodyOf(ROCKET, payload), goalOf('low'));
    const report: RocketReport = {
      id: 1,
      day: 900,
      name: 'Test',
      plan: ROCKET,
      goal: 'low',
      payload,
      job: 'first-human',
      lean: asked.has('breaks') ? 0.5 : lean,
      failures: [],
      end: 'orbit',
      highest: 200,
      success: true,
      record: true,
      pay: 0,
      cost: 0,
      capsule: design,
    };
    void stage.playOwn(report, liveryOf(company)).then(() => {
      lab['film'] = ownNow;
    });
  }
  const host = stage.host.bind(stage);
  stage.host = async (ready) => {
    const film = await host(ready);
    lab['film'] = film;
    return film;
  };
  lab['ready'] = view === 'room' || view === 'choose' || view === 'cabin' || view === 'film';
  createRoot(root).render(
    <StrictMode>
      <Views view={view} stage={stage} plan={planned(company)} />
    </StrictMode>,
  );
}

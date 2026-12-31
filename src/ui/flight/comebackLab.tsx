import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  COMING_BACK,
  type ComebackChoice,
  type ComebackPlan,
  endComeback,
  planComeback,
  priceOfFirst,
  rocketThatReturns,
} from '../../game/company/rocket/comeback.ts';
import { LandStage } from '../../render/land/LandStage.ts';
import { PERFECT } from '../../sim/boosterReturn.ts';
import { useLand } from '../../state/landStore.ts';
import { OwnComeback } from './OwnComeback.tsx';
import '../styles.css';

/**
 * The way back of a first stage without the game around it. The address says what happens: `seed`,
 * `tries` before this one, `perfect`, `fault`, `sea`, `wind`, `places` (`ship`, `field` or both),
 * `luck` (its numbers as JSON), and `place` and `end` for calls that were made before.
 */
const asked = new URLSearchParams(location.search);
const number = (key: string, otherwise: number) => Number(asked.get(key) ?? otherwise);
let last = number('seed', 1);
/** Always the same numbers for the same seed. */
const dice = () => (last = (last * 16807) % 2147483647) / 2147483647;
const places = (asked.get('places') ?? 'field,ship').split(',') as ComebackPlan['places'];
const rocket = rocketThatReturns(
  COMING_BACK,
  2200,
  'low',
  places.includes('field') ? 'field' : 'ship',
);
if (!rocket) throw new Error('This rocket was made for coming back.');
const rolled = planComeback(
  dice,
  { stage: rocket.stage, start: rocket.start, places, worth: priceOfFirst(COMING_BACK) },
  { tries: number('tries', 0), landed: 0, seen: [] },
);
const wind = number('wind', 3);
const fault = (asked.get('fault') ?? null) as ComebackPlan['fault'];
const plan: ComebackPlan = {
  ...rolled,
  ...(asked.has('perfect') && {
    luck: {
      ...PERFECT,
      dark: fault === 'spark',
      ...(JSON.parse(asked.get('luck') ?? '{}') as Partial<typeof PERFECT>),
    },
    wind: { ship: wind, field: wind },
    slope: number('slope', 0),
    fault,
    sign: fault ?? 'green',
  }),
  ...(asked.has('kept') && {
    stage: { ...rolled.stage, propellant: rolled.stage.propellant * number('kept', 1) },
  }),
  ...(asked.has('sea') && { sea: asked.get('sea') as ComebackPlan['sea'] }),
};
const before = {
  ...(asked.has('place') && { place: asked.get('place') }),
  ...(asked.has('end') && { end: asked.get('end') }),
} as ComebackChoice;

function Lab({ stage }: { stage: LandStage }) {
  const [report, setReport] = useState({
    phase: {
      kind: 'comeback',
      plan,
      end: before.place || before.end ? endComeback(plan, before) : null,
    },
  } as const);
  const [over, setOver] = useState(false);
  if (over) return <pre className="relative p-8">{JSON.stringify(report.phase.end, null, 2)}</pre>;
  return (
    <OwnComeback
      report={report}
      stage={stage}
      onAnswer={(choice) =>
        setReport({ phase: { kind: 'comeback', plan, end: endComeback(plan, choice) } })
      }
      onDone={() => setOver(true)}
    />
  );
}

const canvas = document.querySelector('canvas');
const root = document.querySelector('#root');
if (canvas && root) {
  const stage = new LandStage(canvas);
  const lab: Record<string, unknown> = { stage, plan };
  Object.assign(window, { lab });
  const host = stage.host.bind(stage);
  stage.host = async (ready) => {
    const film = await host(ready);
    lab['film'] = film;
    return film;
  };
  await stage.load();
  await stage.whole();
  useLand.setState({ loaded: true, dark: false });
  createRoot(root).render(
    <StrictMode>
      <Lab stage={stage} />
    </StrictMode>,
  );
}

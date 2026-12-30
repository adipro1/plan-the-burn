import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type HomeChoice, endHome, planHome } from '../../game/company/rocket/home.ts';
import { LandStage } from '../../render/land/LandStage.ts';
import { useLand } from '../../state/landStore.ts';
import { OwnHome } from './OwnHome.tsx';
import '../styles.css';

/**
 * The way home without the game around it. The address says what happens: `seed`, `sign`, `held`
 * (seconds, or `never`), `looks`, `wind`, `sea`, `strength`, `shield`, and `way` and `line` for
 * calls that were made before.
 */
const asked = new URLSearchParams(location.search);
const number = (key: string, otherwise: number) => Number(asked.get(key) ?? otherwise);
let last = number('seed', 1);
/** Always the same numbers for the same seed. */
const dice = () => (last = (last * 16807) % 2147483647) / 2147483647;
const rolled = planHome(dice);
const held = asked.get('held');
const plan = {
  ...rolled,
  ...(asked.has('sign') && { sign: asked.get('sign') as typeof rolled.sign }),
  ...(asked.has('looks') && { looks: asked.get('looks') as typeof rolled.looks }),
  ...(asked.has('sea') && { sea: asked.get('sea') as typeof rolled.sea }),
  ...(held !== null && { held: held === 'never' ? null : Number(held) }),
  wind: number('wind', rolled.wind),
  strength: number('strength', rolled.strength),
  shield: number('shield', rolled.shield),
};
const before = {
  ...(asked.has('way') && { way: asked.get('way') }),
  ...(asked.has('line') && { line: asked.get('line') }),
} as HomeChoice;

function Lab({ stage }: { stage: LandStage }) {
  const [report, setReport] = useState({
    phase: { kind: 'home', plan, end: before.way ? endHome(plan, before) : null },
  } as const);
  const [over, setOver] = useState(false);
  if (over) return <pre className="relative p-8">{JSON.stringify(report.phase.end, null, 2)}</pre>;
  return (
    <OwnHome
      report={report}
      stage={stage}
      onAnswer={(choice) =>
        setReport({ phase: { kind: 'home', plan, end: endHome(plan, choice) } })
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

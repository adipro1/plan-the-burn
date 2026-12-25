import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { startCompany } from '../../game/company/company.ts';
import { type CapsuleDesign, FIRST_CAPSULE } from '../../game/company/rocket/capsule.ts';
import { LandStage } from '../../render/land/LandStage.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { useLand } from '../../state/landStore.ts';
import CapsuleWorkshop from '../rocket/CapsuleWorkshop.tsx';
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

const canvas = document.querySelector('canvas');
const root = document.querySelector('#root');
if (canvas && root) {
  const stage = new LandStage(canvas);
  const lab: Record<string, unknown> = { stage, design };
  Object.assign(window, { lab });
  await stage.load();
  useLand.setState({ loaded: true, dark: false });
  const company = startCompany('Aurora', 'normal', 1);
  company.capsule = { design, dummy: [], escape: [] };
  useAgency.setState({ company, title: null });
  lab['ready'] = true;
  createRoot(root).render(
    <StrictMode>
      <Room />
    </StrictMode>,
  );
}

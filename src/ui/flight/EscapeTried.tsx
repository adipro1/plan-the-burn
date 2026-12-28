import type { LandStage } from '../../render/land/LandStage.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { closeEscape } from '../../state/ownFlight.ts';
import { OwnEscapeTest } from './OwnCrew.tsx';
import { forgetCrew } from './crewScene.ts';

/** The escape rocket of the saved agency goes off on the pad. It waits until the player has seen it. */
export default function EscapeTried({ stage }: { stage: LandStage }) {
  const test = useAgency((s) => s.company?.capsule?.test);
  if (!test) return null;
  const leave = () =>
    stage.home(() => {
      closeEscape();
      forgetCrew();
    });
  return <OwnEscapeTest stage={stage} design={test.design} late={test.late} onDone={leave} />;
}

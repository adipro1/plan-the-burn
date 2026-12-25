import { useEffect, useState } from 'react';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { open } from '../../state/agencyStore.ts';
import { launchOwn } from '../../state/ownFlight.ts';
import { useCompany } from '../agency/parts.tsx';
import { crewScene } from '../flight/crewScene.ts';
import CapsuleCrew from './CapsuleCrew.tsx';

/** Who sits in the rocket on the pad. From here the morning of the launch begins. */
export default function Boarding({ stage }: { stage: LandStage }) {
  const { rocket } = hangarOf(useCompany());
  const [chosen, setChosen] = useState<readonly string[] | null>(null);
  const design = rocket?.capsule;
  useEffect(() => {
    if (!chosen || !design) return undefined;
    // Their film is made while the player still looks at their faces.
    const timer = setTimeout(() => void crewScene(stage, design, chosen).catch(() => null), 900);
    return () => clearTimeout(timer);
  }, [stage, design, chosen]);
  useEffect(() => {
    stage.visit('pad');
    return () => stage.visit(null);
  }, [stage]);
  if (!rocket?.capsule || rocket.job === null) return null;
  return (
    <CapsuleCrew
      job={rocket.job}
      design={rocket.capsule}
      onChosen={setChosen}
      onGo={(people) => {
        open(null);
        launchOwn(people);
      }}
      onBack={() => open(null)}
    />
  );
}

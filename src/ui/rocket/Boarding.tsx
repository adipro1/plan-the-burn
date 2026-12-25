import { useEffect, useState } from 'react';
import { HEADLAND } from '../../data/company/buildings.ts';
import type { Warning } from '../../data/company/capsules.ts';
import { dummyInstead, refitCapsule, sendDummy } from '../../game/company/rocket/agency.ts';
import { escapeClosed } from '../../game/company/rocket/capsule.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { launchOwn, tryEscapeOwn } from '../../state/ownFlight.ts';
import { crewText } from '../../text/crewFlight.ts';
import { useCompany } from '../agency/parts.tsx';
import { crewScene } from '../flight/crewScene.ts';
import CapsuleCrew from './CapsuleCrew.tsx';
import CapsulePlace from './CapsulePlace.tsx';

/** Who sits in the rocket on the pad. From here the morning of the launch begins. */
export default function Boarding({ stage }: { stage: LandStage }) {
  const company = useCompany();
  const { rocket } = hangarOf(company);
  const [changes, setChanges] = useState(false);
  const [chosen, setChosen] = useState<readonly string[] | null>(null);
  const design = rocket?.capsule;
  useEffect(() => {
    if (!chosen || !design) return undefined;
    // Their film is made while the player still looks at their faces.
    const timer = setTimeout(() => void crewScene(stage, design, chosen).catch(() => null), 900);
    return () => clearTimeout(timer);
  }, [stage, design, chosen]);
  useEffect(() => {
    stage.visit(HEADLAND);
    return () => stage.visit(null);
  }, [stage]);
  if (!rocket?.capsule || rocket.job === null) return null;
  const { job } = rocket;
  if (changes)
    return (
      <CapsulePlace
        job={job}
        plan={rocket.plan}
        onDone={() => {
          // One that is too heavy for this rocket stays on the drawing board.
          doIt(refitCapsule());
          setChanges(false);
        }}
      />
    );
  const { fix } = crewText.choosing;
  const fixes = (warning: Warning) => {
    if (warning === 'tired' || warning === 'untrained') return null;
    if (warning === 'no-escape-test')
      return escapeClosed(company) === null
        ? { name: fix.test, go: () => void tryEscapeOwn(job) }
        : null;
    if (warning === 'no-dummy')
      return dummyInstead(company) === null
        ? null
        : { name: fix.dummy, go: () => void (doIt(sendDummy()) && open(null)) };
    return { name: fix.capsule, go: () => setChanges(true) };
  };
  return (
    <CapsuleCrew
      job={job}
      fixes={fixes}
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

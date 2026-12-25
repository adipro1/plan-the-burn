import { Suspense, lazy } from 'react';
import type { RocketReport } from '../../game/company/rocket/hangar.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { answerOwn, endOwnPhase, flyWithoutScene } from '../../state/ownFlight.ts';

const OwnHome = lazy(() => import('./OwnHome.tsx').then((all) => ({ default: all.OwnHome })));
const OwnMeet = lazy(() => import('./OwnMeet.tsx'));

/** What comes after the climb: the way home of a capsule, or a meeting with another craft. */
export function OwnPhase({ report, stage }: { report: RocketReport; stage: LandStage }) {
  const Scene = report.phase?.kind === 'home' ? OwnHome : OwnMeet;
  return (
    <Suspense>
      <Scene
        key={report.id}
        report={report}
        stage={stage}
        onAnswer={answerOwn}
        onDone={endOwnPhase}
        onFail={flyWithoutScene}
      />
    </Suspense>
  );
}

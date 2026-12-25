import { Suspense, lazy } from 'react';
import { stepOf } from '../../game/company/rocket/agency.ts';
import type { RocketReport } from '../../game/company/rocket/hangar.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { answerOwn, endMorning, endOwnPhase, flyWithoutScene } from '../../state/ownFlight.ts';

const OwnHome = lazy(() => import('./OwnHome.tsx').then((all) => ({ default: all.OwnHome })));
const OwnMeet = lazy(() => import('./OwnMeet.tsx'));
const OwnMoon = lazy(() => import('./OwnMoon.tsx'));
const OwnMoonwalk = lazy(() => import('./OwnMoonwalk.tsx'));
const OwnMorning = lazy(() => import('./OwnCrew.tsx').then((all) => ({ default: all.OwnMorning })));
const OwnCrew = lazy(() => import('./OwnCrew.tsx').then((all) => ({ default: all.OwnCrew })));
const OwnComeback = lazy(() =>
  import('./OwnComeback.tsx').then((all) => ({ default: all.OwnComeback })),
);

/**
 * What comes before and after the climb: the morning of whoever flies, a first stage that falls back, the way home of a capsule, a meeting
 * with another craft, or a landing on the Moon.
 */
export function OwnPhase({ report, stage }: { report: RocketReport; stage: LandStage }) {
  // The answers change the report, but the scene on the way stays until its film is over.
  const step = useAgency((s) => s.own?.step ?? stepOf(report));
  const { back, phase, capsule, crew = [] } = report;
  const its = { stage, onAnswer: answerOwn, onDone: endOwnPhase, onFail: flyWithoutScene };
  return (
    <Suspense>
      {step === 'morning' && capsule ? (
        <OwnMorning stage={stage} design={capsule} crew={crew} onDone={endMorning} />
      ) : step === 'comeback' && back ? (
        <OwnComeback
          key={`${String(report.id)}-back`}
          report={{ phase: { ...back, rocket: report.plan } }}
          {...its}
        />
      ) : phase?.kind === 'home' ? (
        <OwnHome key={report.id} report={{ phase }} {...its} />
      ) : phase?.kind === 'meet' ? (
        <OwnMeet key={report.id} report={{ phase }} {...its} />
      ) : phase?.kind === 'crew' ? (
        <OwnCrew key={report.id} report={{ phase }} {...its} />
      ) : phase?.kind === 'moon' ? (
        <OwnMoon key={report.id} report={{ phase }} {...its} />
      ) : phase?.kind === 'moonwalk' ? (
        <OwnMoonwalk key={report.id} report={{ phase }} {...its} />
      ) : null}
    </Suspense>
  );
}

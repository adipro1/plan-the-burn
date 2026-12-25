import { useState } from 'react';
import type { RocketReport } from '../../game/company/rocket/hangar.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { closeOwnResult } from '../../state/ownFlight.ts';
import { moonwalkEndText } from '../../text/moonwalk.ts';
import MoonEnd from './MoonEnd.tsx';
import { OwnResult } from './OwnResult.tsx';
import { forgetCrew } from './crewScene.ts';

/** The card of a flight to the Moon. After the first landing the last page of the chapter follows. */
export default function MoonwalkResult({
  report,
  stage,
}: {
  report: RocketReport;
  stage: LandStage;
}) {
  const memory = useAgency((s) => s.company?.moonwalk);
  const [read, setRead] = useState(false);
  const end = report.phase?.kind === 'moonwalk' ? report.phase.end : null;
  if (!end) return null;
  const leave = () =>
    stage.home(() => {
      closeOwnResult();
      forgetCrew();
    });
  if (read) return <MoonEnd onClose={leave} report={report} stage={stage} />;
  // Only the flight that the memory is about ends the chapter.
  const first = end.story === 'walked' && memory?.day === report.day && memory.first === end.first;
  return (
    <OwnResult
      report={report}
      stage={stage}
      words={moonwalkEndText(end)}
      onLeave={first ? () => setRead(true) : leave}
    />
  );
}

import { useEffect } from 'react';
import { moduleJob } from '../../data/company/orbital.ts';
import { chooseModule } from '../../game/company/orbital/station.ts';
import { rocketJobs } from '../../game/company/rocket/agency.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { toRocketWorkshop } from '../agency/rocketSteps.ts';
import { useCompany } from '../agency/parts.tsx';
import { OwnStation } from './OwnStation.tsx';

/** The own station as a screen of the agency. The first look begins its story. */
export default function StationPlace({ stage }: { stage: LandStage }) {
  const company = useCompany();
  const begun = company.orbital !== undefined;
  useEffect(() => {
    if (!begun) doIt(chooseModule(null));
  }, [begun]);
  const next = company.orbital?.next;
  const free = next && rocketJobs(company).includes(moduleJob(next)) && !hangarOf(company).rocket;
  return (
    begun && (
      <OwnStation
        company={company}
        act={doIt}
        stage={stage}
        {...(free && {
          onBuild: () => stage.home(() => toRocketWorkshop(company, moduleJob(next))),
        })}
        onClose={() => stage.home(() => open(null))}
      />
    )
  );
}

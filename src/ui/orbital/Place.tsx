import { useEffect } from 'react';
import { chooseModule } from '../../game/company/orbital/station.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { useCompany } from '../agency/parts.tsx';
import { OwnStation } from './OwnStation.tsx';

/** The own station as a screen of the agency. The first look begins its story. */
export default function StationPlace({ stage }: { stage: LandStage }) {
  const company = useCompany();
  const begun = company.orbital !== undefined;
  useEffect(() => {
    if (!begun) doIt(chooseModule(null));
  }, [begun]);
  return (
    begun && (
      <OwnStation
        company={company}
        act={doIt}
        stage={stage}
        onClose={() => stage.home(() => open(null))}
      />
    )
  );
}

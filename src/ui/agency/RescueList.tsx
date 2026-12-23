import { rescueOptions, takeRescue } from '../../game/company/money.ts';
import type { RescueOption } from '../../game/company/money.ts';
import { doIt } from '../../state/agencyStore.ts';
import { agencyText, buildingText, teamName } from '../../text/agency.ts';
import { SideButton } from '../MainButton.tsx';
import { million } from '../format.ts';
import { useCompany } from './parts.tsx';

const text = agencyText.rescue;

/** Every way to get money when it is gone or nearly gone. */
export function RescueList() {
  const company = useCompany();
  const nameOf = (option: RescueOption) => {
    if (option.kind === 'contract') return text.contract(million(option.gain));
    if (option.kind === 'let-go')
      return text.letGo(option.people, teamName(option.team), million(option.saves));
    const building = company.buildings.find((one) => one.id === option.building);
    return text.sell(buildingText(building?.kind ?? '').name, million(option.gain));
  };
  return (
    <div className="flex flex-col items-start gap-2">
      {rescueOptions(company).map((option) => (
        <SideButton key={JSON.stringify(option)} onClick={() => doIt(takeRescue(option))}>
          {nameOf(option)}
        </SideButton>
      ))}
    </div>
  );
}

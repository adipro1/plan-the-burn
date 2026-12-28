import { useState } from 'react';
import { findMission } from '../../data/company/missions.ts';
import { damages } from '../../game/company/contracts.ts';
import type { Company } from '../../game/company/state.ts';
import { isOnlyHall, rankedRescues } from '../../game/company/rescue.ts';
import { takeRescue } from '../../game/company/money.ts';
import type { RescueOption } from '../../game/company/money.ts';
import { doIt } from '../../state/agencyStore.ts';
import { agencyText, buildingText, clientName, missionText, teamName } from '../../text/agency.ts';
import { shortText } from '../../text/money.ts';
import { rescueText } from '../../text/crew.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { million } from '../format.ts';
import { More, useCompany } from './parts.tsx';

const text = agencyText.rescue;

/** The best ways to get money when it is gone or nearly gone. The rest is folded away. */
export function RescueList() {
  const company = useCompany();
  const { best, others, advised } = rankedRescues(company);
  const [first, ...rest] = best;
  if (!first) return null;
  return (
    <div>
      {advised && <p className="mb-2 text-sm font-semibold text-foil">{rescueText.best}</p>}
      <ul className="flex flex-col gap-2">
        <Way key={keyOf(first)} option={first} gold={advised} />
        {rest.map((option) => (
          <Way key={keyOf(option)} option={option} />
        ))}
      </ul>
      {others.length > 0 && (
        <More label={rescueText.others}>
          <ul className="flex flex-col gap-2">
            {others.map((option) => (
              <Way key={keyOf(option)} option={option} />
            ))}
          </ul>
        </More>
      )}
    </div>
  );
}

const keyOf = (option: RescueOption) =>
  option.kind === 'sell'
    ? `sell ${String(option.building)}`
    : option.kind === 'let-go'
      ? `let-go ${option.team}`
      : option.kind;

/** What the button says, and what it means. */
function wordsOf(company: Company, option: RescueOption): { name: string; why: string } {
  switch (option.kind) {
    case 'contract':
      return { name: text.contract(million(option.gain)), why: rescueText.why.contract };
    case 'let-go':
      return {
        name: text.letGo(option.people, teamName(option.team), million(option.saves)),
        why: rescueText.why['let-go'],
      };
    case 'sell': {
      const building = company.buildings.find(({ id }) => id === option.building);
      const place = buildingText(building?.kind ?? '').name;
      return { name: text.sell(place, million(option.gain)), why: rescueText.why.sell };
    }
    case 'aunt':
      return { name: shortText.aunt.take(million(option.gain)), why: shortText.aunt.why };
    case 'bet': {
      const { penalty } = findMission(option.mission);
      return {
        name: shortText.bet.take(missionText(option.mission).name, million(option.gain)),
        why: shortText.bet.why(million(damages(company, penalty?.money ?? 0))),
      };
    }
    case 'early': {
      const client = company.contracts.find(({ id }) => id === option.contract)?.client ?? '';
      return {
        name: shortText.early.take(middle(clientName(client)), million(option.gain)),
        why: shortText.early.why(million(option.costs)),
      };
    }
  }
}

/** A name in the middle of a sentence. */
const middle = (name: string) => name.replace(/^(The|A|An) /, (word) => word.toLowerCase());

function Way({ option, gold = false }: { option: RescueOption; gold?: boolean }) {
  const company = useCompany();
  const [asking, setAsking] = useState(false);
  const building =
    option.kind === 'sell' ? company.buildings.find(({ id }) => id === option.building) : undefined;
  const place = buildingText(building?.kind ?? '').name;
  const take = () => doIt(takeRescue(option));
  const Button = gold ? MainButton : SideButton;
  const { name, why } = wordsOf(company, option);
  const only = building && isOnlyHall(company, building);
  if (asking && option.kind === 'sell')
    return (
      <li className="card">
        <p className="font-medium">{rescueText.sure(place)}</p>
        {only && <p className="mt-1 text-danger">{rescueText.hall}</p>}
        <div className="mt-3 flex flex-wrap gap-3">
          <SideButton onClick={take}>{rescueText.yes(million(option.gain))}</SideButton>
          <SideButton onClick={() => setAsking(false)}>{rescueText.no}</SideButton>
        </div>
      </li>
    );
  return (
    <li className="card">
      <Button onClick={option.kind === 'sell' ? () => setAsking(true) : take}>{name}</Button>
      <p className="mt-2 text-sm text-muted">{only ? rescueText.hall : why}</p>
    </li>
  );
}

import { useState } from 'react';
import { isOnlyHall, rankedRescues } from '../../game/company/rescue.ts';
import { takeRescue } from '../../game/company/money.ts';
import type { RescueOption } from '../../game/company/money.ts';
import { doIt } from '../../state/agencyStore.ts';
import { agencyText, buildingText, teamName } from '../../text/agency.ts';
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

function Way({ option, gold = false }: { option: RescueOption; gold?: boolean }) {
  const company = useCompany();
  const [asking, setAsking] = useState(false);
  const building =
    option.kind === 'sell' ? company.buildings.find(({ id }) => id === option.building) : undefined;
  const place = buildingText(building?.kind ?? '').name;
  const take = () => doIt(takeRescue(option));
  const Button = gold ? MainButton : SideButton;
  const name =
    option.kind === 'contract'
      ? text.contract(million(option.gain))
      : option.kind === 'let-go'
        ? text.letGo(option.people, teamName(option.team), million(option.saves))
        : text.sell(place, million(option.gain));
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
      <p className="mt-2 text-sm text-muted">
        {only ? rescueText.hall : rescueText.why[option.kind]}
      </p>
    </li>
  );
}

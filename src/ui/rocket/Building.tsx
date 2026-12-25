import type { Building, Company } from '../../game/company/state.ts';
import { buildingDays } from '../../game/company/rocket/agency.ts';
import type { BuiltRocket } from '../../game/company/rocket/hangar.ts';
import { winsOf } from '../../game/company/land.ts';
import { open } from '../../state/agencyStore.ts';
import { rocketText as text } from '../../text/rocket.ts';
import { bestOf, growthOf } from '../agency/growth.ts';
import { million } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';

/** The way to a larger hall, or null if this hall cannot grow now. */
export function growingHall(company: Company) {
  const hall = bestOf(company, 'hall');
  if (!hall) return null;
  if (hall.works)
    return {
      hall,
      opens: hall.works.ready - company.day,
      ready: false,
      wise: false,
      cost: 0,
      note: '',
    };
  const growth = growthOf(company, hall);
  if (!growth || growth.locked === 'chapter-not-open') return null;
  const words = text.hall;
  const note = growth.locked
    ? words.wins(Math.max(1, growth.needs.wins - winsOf(company)))
    : growth.short > 0
      ? words.short(million(company.money))
      : growth.wise
        ? words.days(growth.days)
        : words.leaves(million(growth.left));
  return { hall, opens: null, ready: growth.ready, wise: growth.wise, cost: growth.cost, note };
}

/** Leads to the card of the hall, where the player sees what a larger one does, and decides. */
export function EnlargeHall({
  hall,
  cost,
  wise,
  note,
}: {
  hall: Building;
  cost: number;
  wise: boolean;
  note: string;
}) {
  const Button = wise ? MainButton : SideButton;
  return (
    <div className="rk-build">
      <Button onClick={() => open('build', { plot: hall.plot })}>
        {text.hall.enlarge(million(cost))}
      </Button>
      <p>{note}</p>
    </div>
  );
}

/** The rocket that has the hall now, and how long it still needs. */
export function InHall({ company, rocket }: { company: Company; rocket: BuiltRocket }) {
  const words = text.inHall;
  const { stage, until, firings } = rocket;
  const working = (stage === 'building' || stage === 'firing') && until !== null;
  const left = working ? Math.max(1, Math.ceil((until ?? 0) - company.day)) : 0;
  const planned =
    stage === 'firing' ? (firings?.at(-1)?.days ?? 0) : buildingDays(company, rocket.plan);
  const total = Math.max(left, planned);
  return (
    <div className="rk-in-hall">
      <b>{rocket.name}</b>
      <div className="ws-bar" role="presentation">
        <div style={{ width: `${String(Math.max(0.03, 1 - left / total) * 100)}%` }} />
      </div>
      <span>{stage === 'building' || stage === 'firing' ? words[stage](left) : words[stage]}</span>
    </div>
  );
}

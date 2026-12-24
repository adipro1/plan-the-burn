import { BUILDINGS } from '../../data/company/buildings.ts';
import { nextStep, savingsForPad } from '../../game/company/guide.ts';
import { open } from '../../state/agencyStore.ts';
import { agencyText, buildingText } from '../../text/agency.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { MainButton } from '../MainButton.tsx';
import { million } from '../format.ts';
import { buildPad } from './rocketSteps.ts';
import { BuildingPicture } from './Standing.tsx';
import { Bar, Small, useCompany } from './parts.tsx';

const text = chapterTwoText.pad;

/** The launch pad has its own place by the sea, so it is offered before all the plots. */
export function Headland() {
  const company = useCompany();
  if (!savingsForPad(company)) return null;
  const { cost, days } = BUILDINGS.pad[1];
  const best = nextStep(company).kind === 'pad';
  const build = () => void (buildPad() && open(null));
  return (
    <section className="card building-card headland mb-5" data-best={best || undefined}>
      <BuildingPicture kind="pad" level={1} />
      <div className="building-card-text">
        <p className="text-lg leading-tight font-bold">{buildingText('pad').name}</p>
        <p className="mt-1 leading-snug">{text.place}</p>
        <p className="mt-1 mb-3 text-muted">{agencyText.build.cost(million(cost), days)}</p>
        <div className="mt-auto">
          {best ? (
            <MainButton onClick={build}>{agencyText.build.place}</MainButton>
          ) : company.money >= cost ? (
            <Small onClick={build}>{agencyText.build.place}</Small>
          ) : (
            <Savings />
          )}
        </div>
      </div>
    </section>
  );
}

/** How far the money for the launch pad is, so that every job brings it closer. */
export function Savings() {
  const company = useCompany();
  const savings = savingsForPad(company);
  if (!savings || savings.have >= savings.needed) return null;
  const { have, needed } = savings;
  const { cost } = BUILDINGS.pad[1];
  return (
    <div className="mt-3" title={text.why(million(cost), million(needed - cost))}>
      <p className="flex justify-between gap-3 text-sm font-semibold">
        <span>{text.saving}</span>
        <span className="text-foil">{text.amount(million(have), million(needed))}</span>
      </p>
      <Bar value={have} most={needed} bad={false} label={text.saving} />
    </div>
  );
}

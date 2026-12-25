import { BUILDINGS } from '../../data/company/buildings.ts';
import { nextStep, savingsForPad } from '../../game/company/guide.ts';
import { LEFT, savingsForWorks } from '../../game/company/way.ts';
import { savingsForCentre } from '../../game/company/moonway.ts';
import { open } from '../../state/agencyStore.ts';
import { agencyText, buildingText } from '../../text/agency.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { chapterThreeText } from '../../text/chapter-three.ts';
import { MainButton } from '../MainButton.tsx';
import { million } from '../format.ts';
import { buildPad } from './rocketSteps.ts';
import { BuildingPicture } from './Standing.tsx';
import { Bar, Small, useCompany } from './parts.tsx';

const text = chapterTwoText.pad;
const build = () => void (buildPad() && open(null));

/** The launch pad has its own place by the sea, so it is offered before all the plots. */
export function Headland() {
  const company = useCompany();
  if (!savingsForPad(company)) return null;
  const { cost, days } = BUILDINGS.pad[1];
  const best = nextStep(company).kind === 'pad';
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
  const saving = text.saving(million(savings.needed - BUILDINGS.pad[1].cost));
  return (
    <div className="mt-3">
      <SavingsBar {...savings} saving={saving} />
    </div>
  );
}

/** The larger building that the next step needs, as long as the money for it is not there. */
export function WorksSavings() {
  const company = useCompany();
  const savings = savingsForWorks(company);
  if (!savings || savings.have >= savings.needed) return null;
  const { why, building } = savings;
  const words = chapterTwoText.works[why][building.kind];
  if (!words) return null;
  const { button, keep } = chapterTwoText.works;
  return (
    <div className="mt-4 border-t border-line pt-3">
      <p className="font-bold">{words.text}</p>
      <p className="mb-2 text-sm text-muted">
        {words.about}{' '}
        <button
          type="button"
          className="text-sky underline"
          onClick={() => open('build', { plot: building.plot })}
        >
          {button}
        </button>
      </p>
      <SavingsBar {...savings} saving={keep(words.saving, million(LEFT))} />
    </div>
  );
}

/** The training centre costs more than most people of the agency have ever seen at once. */
export function CentreSavings() {
  const savings = savingsForCentre(useCompany(), LEFT);
  if (!savings || savings.have >= savings.needed) return null;
  const { savings: words, centreKeep, steps } = chapterThreeText;
  return (
    <div className="mt-4 border-t border-line pt-3">
      <p className="font-bold">{words.text}</p>
      <p className="mb-2 text-sm text-muted">
        {words.about}{' '}
        <button type="button" className="text-sky underline" onClick={() => open('astronauts')}>
          {steps.centre.button}
        </button>
      </p>
      <SavingsBar {...savings} saving={centreKeep(million(LEFT))} />
    </div>
  );
}

function SavingsBar({ have, needed, saving }: { have: number; needed: number; saving: string }) {
  return (
    <>
      <p className="flex justify-between gap-3 text-sm font-semibold">
        <span>{saving}</span>
        <span className="text-foil">{text.amount(million(have), million(needed))}</span>
      </p>
      <Bar value={have} most={needed} bad={false} label={saving} />
    </>
  );
}

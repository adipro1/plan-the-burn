import { useState } from 'react';
import { BODIES } from '../../data/company/bodies.ts';
import { findMission } from '../../data/company/missions.ts';
import { PARTS } from '../../data/company/parts.ts';
import type { PartFunction } from '../../data/company/parts.ts';
import { progress } from '../../game/company/contracts.ts';
import { check, needsOf, sameDesign } from '../../game/company/design.ts';
import type { Check, Needs, Plan } from '../../game/company/design.ts';
import { hallLimit } from '../../game/company/land.ts';
import { cannotBuy, SUPPLIERS } from '../../game/company/shop.ts';
import type { Company, Contract, Supplier } from '../../game/company/state.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import {
  agencyText,
  changeText,
  partText,
  problemText,
  spotName,
  supplierText,
} from '../../text/agency.ts';
import { MainButton } from '../MainButton.tsx';
import { kg, metresPerSecond, million, watts } from '../format.ts';
import { buildDesign, freshName, priceOfPlan } from './plan.ts';
import { jobName } from './names.ts';
import { SatelliteDrawing } from './SatelliteDrawing.tsx';
import { Bar, Facts, More, Sheet, useCompany } from './parts.tsx';

const text = agencyText.designer;
/** What every satellite needs, besides what its job asks for. */
const ALWAYS: readonly PartFunction[] = ['radio', 'battery', 'panel'];

/** Builds a satellite for one job, part by part. */
export function Designer({ contract }: { contract: Contract }) {
  const company = useCompany();
  const needs = needsOf(contract.mission);
  const [plan, setPlan] = useState<Plan>(() => firstPlan(company, needs));
  const [name, setName] = useState(() => freshName(company, contract));
  const [everything, setEverything] = useState(false);
  const [supplier, setSupplier] = useState<Supplier>('standard');
  const all = Object.keys(BODIES[plan.body]?.spots ?? {}).filter(
    (key) => choicesFor(company, plan.body, key, null).length > 0,
  );
  const needed = all.filter((key) => isNeeded(plan.body, key, needs));
  const [spot, setSpot] = useState<string | null>(
    () => needed.find((key) => plan.parts[key] === undefined) ?? needed[0] ?? null,
  );
  // Spots that this job does not need stay out of the way until the player asks for them.
  const spots = everything
    ? all
    : all.filter((key) => needed.includes(key) || plan.parts[key] !== undefined);
  const numbers = check(plan, needs, company);
  const [first] = numbers.problems;
  const known = company.designs.filter(
    (design) => design.flown > 0 && check(design, needs, company).problems.length === 0,
  );
  const twin = company.designs.find((design) => sameDesign(design, plan));
  const bill = priceOfPlan(company, plan, supplier);

  /** A chosen part goes in, and the drawing goes on to the next spot that is still empty. */
  const put = (key: string | null) => {
    if (spot === null) return;
    const was = plan.parts[spot];
    const parts = Object.fromEntries(Object.entries(plan.parts).filter(([at]) => at !== spot));
    if (key !== null) parts[spot] = key;
    setPlan({ ...plan, parts });
    if (was !== undefined || key === null) return;
    const next = needed.find((at) => parts[at] === undefined);
    if (next) setSpot(next);
  };
  const build = () => {
    if (doIt(buildDesign(plan, name, contract.id, supplier))) open(null);
  };

  return (
    <Sheet
      title={jobName(contract)}
      wide
      foot={
        <>
          <output className={first ? 'text-danger' : ''}>
            {first ? `${problemText(first.problem)} ${changeText(first.change)}` : text.fits}
          </output>
          <span className="shrink-0">
            <MainButton onClick={build} disabled={first !== undefined}>
              {text.order(million(bill.total))}
            </MainButton>
          </span>
        </>
      }
    >
      <div className="grid grid-cols-[1fr_360px] gap-7">
        <div>
          <div className="blueprint px-12 py-2">
            <SatelliteDrawing
              parts={plan.parts}
              spots={spots}
              chosen={spot}
              onChoose={setSpot}
              cargo={needs.cargo !== undefined}
            />
          </div>
          <Numbers numbers={numbers} plan={plan} needs={needs} contract={contract} />
        </div>
        <div>
          {spot !== null && (
            <Choices
              company={company}
              plan={plan}
              spot={spot}
              needs={everything ? null : needs}
              needed={needed.includes(spot)}
              onChoose={put}
            />
          )}
          <fieldset className="mt-7">
            <legend className="mb-1 text-lg font-medium">{text.supplier}</legend>
            {(Object.keys(SUPPLIERS) as Supplier[]).map((key) => (
              <Choice
                key={key}
                group="supplier"
                checked={supplier === key}
                onChoose={() => setSupplier(key)}
                name={supplierText(key).name}
                about={supplier === key ? supplierText(key).text : ''}
                aside={`${million(priceOfPlan(company, plan, key).total)}, ${agencyText.days(SUPPLIERS[key].days)}`}
              />
            ))}
          </fieldset>
          <More label={text.more}>
            {all.length > needed.length && (
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  className="tick"
                  checked={everything}
                  onChange={(event) => setEverything(event.target.checked)}
                />
                {text.all}
              </label>
            )}
            {known.length > 0 && (
              <label className="mt-5 block">
                {text.saved}
                <select
                  className="land-field mt-1"
                  value={twin && twin.flown > 0 ? String(twin.id) : ''}
                  onChange={(event) => {
                    const design = known.find((one) => String(one.id) === event.target.value);
                    if (design) setPlan({ body: design.body, parts: { ...design.parts } });
                  }}
                >
                  <option value="">{text.fresh}</option>
                  {known.map((design) => (
                    <option key={design.id} value={design.id}>
                      {text.flown(design.name, design.flown)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Bodies company={company} plan={plan} onChange={setPlan} />
            {!twin && (
              <label className="mt-5 block">
                {text.name}
                <input
                  className="land-field mt-1"
                  value={name}
                  maxLength={40}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
            )}
            {bill.stored > 0 && <p className="mt-4">{text.fromStore(bill.stored)}</p>}
          </More>
        </div>
      </div>
    </Sheet>
  );
}

function Numbers({
  numbers,
  plan,
  needs,
  contract,
}: {
  numbers: Check;
  plan: Plan;
  needs: Needs;
  contract: Contract;
}) {
  const company = useCompany();
  const limit = Math.min(BODIES[plan.body]?.limit ?? 0, hallLimit(company));
  const { done, needed } = progress(company, findMission(contract.mission));
  const rest = (contract.pay - contract.paid) / Math.max(1, needed - done);
  return (
    <div className="mt-5">
      <p className="flex justify-between">
        <span>{text.weight}</span>
        <span>
          {kg(numbers.mass)} <span className="text-muted">{text.limit(kg(limit))}</span>
        </span>
      </p>
      <Bar label={text.weight} value={numbers.mass} most={limit} bad={numbers.mass > limit} />
      {needs.deltaV > 0 && (
        <>
          <p className="mt-4 flex justify-between">
            <span>{text.range}</span>
            <span>
              {metresPerSecond(numbers.deltaV)}{' '}
              <span className="text-muted">{text.needs(metresPerSecond(needs.deltaV))}</span>
            </span>
          </p>
          <Bar
            label={text.range}
            value={numbers.deltaV}
            most={needs.deltaV}
            bad={numbers.deltaV < needs.deltaV}
          />
        </>
      )}
      <div className="mt-4">
        <Facts
          list={[
            ...(needs.cargo
              ? ([
                  [
                    text.cargo,
                    text.cargoIs(
                      kg(needs.cargo.mass),
                      needs.cargo.uses > 0 ? watts(needs.cargo.uses) : '',
                    ),
                  ],
                ] as const)
              : []),
            [text.pays, million(rest)],
          ]}
        />
      </div>
    </div>
  );
}

function Choices({
  company,
  plan,
  spot,
  needs,
  needed,
  onChoose,
}: {
  company: Company;
  plan: Plan;
  spot: string;
  /** Null shows every part that fits, not only those that help with this job. */
  needs: Needs | null;
  needed: boolean;
  onChoose: (part: string | null) => void;
}) {
  const now = plan.parts[spot];
  return (
    <fieldset>
      <legend className="mb-1 text-lg font-medium">{spotName(spot)}</legend>
      {choicesFor(company, plan.body, spot, needs).map((key) => (
        <Choice
          key={key}
          group="part"
          checked={now === key}
          onChoose={() => onChoose(key)}
          name={partText(key).name}
          about={partText(key).text}
          aside={`${kg((PARTS[key]?.mass ?? 0) + (PARTS[key]?.propellant ?? 0))}, ${million(PARTS[key]?.price ?? 0)}`}
        />
      ))}
      {(!needed || needs === null) && (
        <Choice
          group="part"
          checked={now === undefined}
          onChoose={() => onChoose(null)}
          name={text.leave}
        />
      )}
    </fieldset>
  );
}

function Bodies({
  company,
  plan,
  onChange,
}: {
  company: Company;
  plan: Plan;
  onChange: (plan: Plan) => void;
}) {
  const bodies = Object.keys(BODIES).filter((key) => cannotBuy(company, key) === null);
  if (bodies.length < 2) return null;
  return (
    <fieldset className="mt-6">
      <legend className="text-lg font-medium">{text.body}</legend>
      {bodies.map((key) => (
        <Choice
          key={key}
          group="body"
          checked={plan.body === key}
          onChoose={() => onChange({ ...plan, body: key })}
          name={partText(key).name}
          about={partText(key).text}
          aside={`${kg(BODIES[key]?.mass ?? 0)}, ${million(BODIES[key]?.price ?? 0)}`}
        />
      ))}
    </fieldset>
  );
}

function Choice({
  group,
  checked,
  onChoose,
  name,
  about,
  aside,
}: {
  group: string;
  checked: boolean;
  onChoose: () => void;
  name: string;
  about?: string;
  aside?: string;
}) {
  return (
    <label className="mt-1 flex cursor-pointer gap-3 border-t border-text/20 py-3">
      <input
        type="radio"
        name={group}
        className="choice mt-1"
        checked={checked}
        onChange={onChoose}
      />
      <span className="min-w-0 flex-1">
        <span className="flex justify-between gap-3">
          <span className={checked ? 'font-medium' : ''}>{name}</span>
          {aside && <span className="text-sm whitespace-nowrap text-muted">{aside}</span>}
        </span>
        {about && <span className="block text-sm text-muted">{about}</span>}
      </span>
    </label>
  );
}

/** The parts that fit into a spot, that the team knows, and that help with the job. */
function choicesFor(company: Company, body: string, spot: string, needs: Needs | null): string[] {
  const accepts = BODIES[body]?.spots[spot]?.accepts ?? [];
  const wanted = needs && isNeeded(body, spot, needs) ? useful(needs) : null;
  return Object.entries(PARTS)
    .filter(([, part]) => accepts.includes(part.function))
    .filter(([, part]) => wanted === null || wanted.includes(part.function))
    .map(([key]) => key)
    .filter((key) => cannotBuy(company, key) === null);
}

const useful = (needs: Needs): readonly PartFunction[] => [
  ...ALWAYS,
  ...needs.functions,
  ...(needs.deltaV > 0 ? (['engine', 'tank'] as const) : []),
];

function isNeeded(body: string, spot: string, needs: Needs): boolean {
  const accepts = BODIES[body]?.spots[spot]?.accepts ?? [];
  return spot !== 'instrument-2' && accepts.some((one) => useful(needs).includes(one));
}

/** A design that has already worked, if it fits the job. Otherwise an empty body. */
function firstPlan(company: Company, needs: Needs): Plan {
  const proven = company.designs.find(
    (design) => design.flown > 0 && check(design, needs, company).problems.length === 0,
  );
  return proven
    ? { body: proven.body, parts: { ...proven.parts } }
    : { body: 'small-satellite', parts: {} };
}

import { useState } from 'react';
import { BODIES } from '../../data/company/bodies.ts';
import { PARTS } from '../../data/company/parts.ts';
import type { PartFunction } from '../../data/company/parts.ts';
import { progress } from '../../game/company/contracts.ts';
import { check, needsOf, sameDesign, saveDesign } from '../../game/company/design.ts';
import type { Check, Needs, Plan } from '../../game/company/design.ts';
import { findMission } from '../../data/company/missions.ts';
import { hallLimit } from '../../game/company/land.ts';
import { cannotBuy, itemInfo, priceOf, SUPPLIERS } from '../../game/company/shop.ts';
import type { Company, Contract, Design, Supplier } from '../../game/company/state.ts';
import { startCraft } from '../../game/company/workshop.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import {
  agencyText,
  changeText,
  missionText,
  partText,
  problemText,
  spotName,
  supplierText,
} from '../../text/agency.ts';
import { MainButton } from '../MainButton.tsx';
import { kg, metresPerSecond, million } from '../format.ts';
import { SatelliteDrawing } from './SatelliteDrawing.tsx';
import { Bar, Sheet, useCompany } from './parts.tsx';

const text = agencyText.designer;
/** What every satellite needs, besides what its job asks for. */
const ALWAYS: readonly PartFunction[] = ['radio', 'battery', 'panel'];

/** Builds a satellite for one job, part by part. */
export function Designer({ contract }: { contract: Contract }) {
  const company = useCompany();
  const mission = missionText(contract.mission);
  const needs = needsOf(contract.mission);
  const [plan, setPlan] = useState<Plan>(() => firstPlan(company, needs));
  const [name, setName] = useState(() => freshName(company, mission.name));
  const [spot, setSpot] = useState<string | null>('antenna');
  const [supplier, setSupplier] = useState<Supplier>('standard');
  const numbers = check(plan, needs, company);
  const spots = Object.keys(BODIES[plan.body]?.spots ?? {}).filter(
    (key) => choicesFor(company, plan.body, key).length > 0,
  );
  const known = company.designs.filter(
    (design) => design.flown > 0 && check(design, needs, company).problems.length === 0,
  );
  const twin = company.designs.find((design) => sameDesign(design, plan));
  const bill = price(company, plan, supplier);

  const [first] = numbers.problems;

  const build = () => {
    const done = doIt((draft) => {
      let id = draft.designs.find((design) => sameDesign(design, plan))?.id;
      if (id === undefined) {
        const why = saveDesign(name, plan.body, plan.parts)(draft);
        if (why) return why;
        id = draft.designs.at(-1)?.id ?? 0;
      }
      return startCraft(id, contract.id, supplier)(draft);
    });
    if (done) open('craft');
  };

  return (
    <Sheet
      title={text.for(mission.name)}
      wide
      foot={
        <>
          <output>
            {first ? (
              <>
                <span className="text-danger">{problemText(first.problem)}</span>{' '}
                {changeText(first.change)}
              </>
            ) : (
              text.fits
            )}
          </output>
          <span className="shrink-0">
            <MainButton onClick={build} disabled={first !== undefined}>
              {text.order(million(bill.total))}
            </MainButton>
          </span>
        </>
      }
    >
      <div className="grid grid-cols-[1fr_360px] gap-8">
        <div>
          <SatelliteDrawing parts={plan.parts} spots={spots} chosen={spot} onChoose={setSpot} />
          <Numbers numbers={numbers} plan={plan} needs={needs} bill={bill} contract={contract} />
        </div>
        <div>
          {known.length > 0 && (
            <label className="mb-5 block">
              <span className="text-muted">{text.saved}</span>
              <select
                className="land-field mt-1"
                value={twin && twin.flown > 0 ? String(twin.id) : ''}
                onChange={(event) => {
                  const design = known.find((one) => String(one.id) === event.target.value);
                  if (design) setPlan({ body: design.body, parts: { ...design.parts } });
                }}
              >
                <option value="">{agencyText.craft.flown(0)}</option>
                {known.map((design) => (
                  <option key={design.id} value={design.id}>
                    {`${design.name}. ${agencyText.craft.flown(design.flown)}`}
                  </option>
                ))}
              </select>
            </label>
          )}
          {spot === null ? (
            <p className="text-muted">{text.choose}</p>
          ) : (
            <Choices
              company={company}
              plan={plan}
              spot={spot}
              needed={isNeeded(plan.body, spot, needs)}
              onChange={setPlan}
            />
          )}
          <Bodies company={company} plan={plan} onChange={setPlan} />
          <fieldset className="mt-6">
            <legend className="text-lg font-medium">{text.supplier}</legend>
            {(Object.keys(SUPPLIERS) as Supplier[]).map((key) => (
              <Choice
                key={key}
                group="supplier"
                checked={supplier === key}
                onChoose={() => setSupplier(key)}
                name={supplierText(key).name}
                about={supplierText(key).text}
                aside={`${million(price(company, plan, key).total)}, ${text.days(SUPPLIERS[key].days)}`}
              />
            ))}
          </fieldset>
          {!twin && (
            <label className="mt-6 block">
              <span className="text-muted">{text.name}</span>
              <input
                className="land-field mt-1"
                value={name}
                maxLength={40}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          )}
        </div>
      </div>
    </Sheet>
  );
}

function Numbers({
  numbers,
  plan,
  needs,
  bill,
  contract,
}: {
  numbers: Check;
  plan: Plan;
  needs: Needs;
  bill: { total: number; stored: number };
  contract: Contract;
}) {
  const company = useCompany();
  const limit = Math.min(BODIES[plan.body]?.limit ?? 0, hallLimit(company));
  const { done, needed } = progress(company, findMission(contract.mission));
  const rest = (contract.pay - contract.paid) / Math.max(1, needed - done);
  return (
    <div className="mt-4">
      <p className="flex justify-between">
        <span>{text.weight}</span>
        <span>
          {kg(numbers.mass)} <span className="text-muted">{text.limit(kg(limit))}</span>
        </span>
      </p>
      <Bar
        label={text.weight}
        value={numbers.mass}
        mark={limit}
        most={limit * 1.25}
        bad={numbers.mass > limit}
      />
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
            mark={needs.deltaV}
            most={needs.deltaV * 2}
            bad={numbers.deltaV < needs.deltaV}
          />
        </>
      )}
      <p className="mt-4 flex justify-between">
        <span>{text.cost}</span>
        <span>{million(bill.total)}</span>
      </p>
      <p className="text-sm text-muted">{text.pays(million(rest))}</p>
      {bill.stored > 0 && <p className="text-sm text-muted">{text.fromStore(bill.stored)}</p>}
    </div>
  );
}

function Choices({
  company,
  plan,
  spot,
  needed,
  onChange,
}: {
  company: Company;
  plan: Plan;
  spot: string;
  needed: boolean;
  onChange: (plan: Plan) => void;
}) {
  const now = plan.parts[spot];
  const put = (key: string | null) => {
    const parts = Object.fromEntries(Object.entries(plan.parts).filter(([at]) => at !== spot));
    onChange({ ...plan, parts: key === null ? parts : { ...parts, [spot]: key } });
  };
  return (
    <fieldset>
      <legend className="text-lg font-medium">
        {spotName(spot)}
        {needed && <span className="ml-2 text-base font-normal text-muted">{text.needed}</span>}
      </legend>
      {choicesFor(company, plan.body, spot).map((key) => (
        <Choice
          key={key}
          group="part"
          checked={now === key}
          onChoose={() => put(key)}
          name={partText(key).name}
          about={partText(key).text}
          aside={`${kg((PARTS[key]?.mass ?? 0) + (PARTS[key]?.propellant ?? 0))}, ${million(PARTS[key]?.price ?? 0)}`}
        />
      ))}
      <Choice
        group="part"
        checked={now === undefined}
        onChoose={() => put(null)}
        name={text.leave}
      />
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
    <label className="mt-1 flex cursor-pointer gap-3 border-t border-muted/20 py-2.5 first-of-type:border-t-0">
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

/** The parts that fit into a spot and that the team knows. */
function choicesFor(company: Company, body: string, spot: string): string[] {
  const accepts = BODIES[body]?.spots[spot]?.accepts ?? [];
  return Object.entries(PARTS)
    .filter(([key, part]) => accepts.includes(part.function) && cannotBuy(company, key) === null)
    .map(([key]) => key);
}

function isNeeded(body: string, spot: string, needs: Needs): boolean {
  const accepts = BODIES[body]?.spots[spot]?.accepts ?? [];
  const wanted = [...ALWAYS, ...needs.functions, ...(needs.deltaV > 0 ? ['engine', 'tank'] : [])];
  return spot !== 'instrument-2' && accepts.some((one) => wanted.includes(one));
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

function freshName(company: Company, mission: string): string {
  const taken = new Set(company.designs.map((design: Design) => design.name));
  let n = 1;
  while (taken.has(`${mission} ${String(n)}`)) n += 1;
  return `${mission} ${String(n)}`;
}

/** What still has to be bought from a supplier, less what is already in the store. */
function price(company: Company, plan: Plan, supplier: Supplier) {
  const loose = company.stock.filter((item) => item.craft === null).map((item) => item.part);
  let [total, stored] = [0, 0];
  for (const key of [plan.body, ...Object.values(plan.parts)]) {
    const at = loose.indexOf(key);
    if (at >= 0) {
      loose.splice(at, 1);
      stored += 1;
    } else if (itemInfo(key)) total += priceOf(key, supplier);
  }
  return { total, stored };
}

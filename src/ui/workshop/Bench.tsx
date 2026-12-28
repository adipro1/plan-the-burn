import { Tip } from '../agency/Tip.tsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { needsOf } from '../../game/company/design.ts';
import { act } from '../../game/company/engine.ts';
import { clientLends } from '../../game/company/contracts.ts';
import { launch, launchOffer } from '../../game/company/flight.ts';
import type { Craft, TestKind, TestResult, TestStrength } from '../../game/company/state.ts';
import { runTest, successRange, testOffer, testRisk, TESTS } from '../../game/company/workshop.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { doIt, open, useAgency, runTime } from '../../state/agencyStore.ts';
import { partText, refusalText } from '../../text/agency.ts';
import { workshopText } from '../../text/workshop.ts';
import { shortText } from '../../text/money.ts';
import { playText } from '../../text/play.ts';
import { troubleChance } from '../../game/company/flightPlan.ts';
import { million, percent, price } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import { craftName } from '../agency/names.ts';
import { useCompany } from '../agency/parts.tsx';
import { Lever } from './Lever.tsx';
import { Dial, GOOD_CHANCE, POOR_CHANCE, Says, Sign } from './pieces.tsx';
import { Corner, Label, usePatchOnCrate } from './WorkshopScreen.tsx';

const text = workshopText.bench;
const words = playText.bench;
const whole = (share: number) => percent(Math.round(share * 100) / 100);
/** Milliseconds between two parts that come loose, and before the crew picks everything up. */
const NEXT_CRACK = 420;
const PICK_UP = 2600;

/** A finished satellite on the test bench: shake it, heat it, or send it off as it is. */
export function Bench({ stage, craft }: { stage: LandStage; craft: Craft }) {
  const company = useCompany();
  const why = useAgency((s) => s.why);
  const { workshop } = stage;
  const mission = company.contracts.find((one) => one.id === craft.contract)?.mission ?? null;
  const design = company.designs.find((one) => one.id === craft.design);
  const tests = (Object.keys(TESTS) as TestKind[]).filter(
    (one) => testOffer(company, craft, one) !== 'nothing-to-fire',
  );
  const isOpen = (one: TestKind) =>
    !craft.tests.includes(one) && typeof testOffer(company, craft, one) !== 'string';
  const [test, setTest] = useState<TestKind>(() => tests.find(isOpen) ?? tests[0] ?? 'shaking');
  const [insured, setInsured] = useState(false);
  /** While parts lie on the floor, the next test has to wait. */
  const [mess, setMess] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const parts = design && JSON.stringify([design.body, design.parts]);
  const pink = craft.pink ?? false;
  const cargo = mission !== null && needsOf(mission).cargo !== undefined;
  useEffect(() => {
    if (!parts) return undefined;
    const [body, fitted] = JSON.parse(parts) as [string, Record<string, string>];
    workshop.clear();
    workshop.tell({ wanted: [] });
    workshop.show({ body, parts: fitted, cargo, pink }, true);
    const running = timers.current;
    return () => {
      for (const timer of running) clearTimeout(timer);
      workshop.repair();
      workshop.tell({ test: null });
    };
  }, [workshop, parts, cargo, pink]);
  const done = craft.tests.includes(test);
  const offer = testOffer(company, craft, test);
  const locked = !done && typeof offer === 'string';
  const machine = done || locked ? null : test;
  useEffect(() => {
    // The heat lamps go only when everything has cooled down and the crew is through.
    if (machine) workshop.tell({ test: machine });
    else {
      const timer = setTimeout(() => {
        workshop.tell({ test: null });
      }, PICK_UP);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [workshop, machine]);
  usePatchOnCrate(stage, mission);

  const run = (how: TestStrength) => {
    if (!doIt(runTest(craft.id, test, how))) return play('wrong');
    const after = useAgency.getState().company?.crafts.find((one) => one.id === craft.id);
    const result = after?.lastTest;
    if (!result) return undefined;
    const loose = [
      ...result.found.map(({ part }) => part),
      ...(result.broke ? [result.broke] : []),
    ];
    if (loose.length === 0) return play('confirm');
    setMess(true);
    loose.forEach((part, i) => {
      const fall = () => {
        workshop.breakOff(part, result.test);
        play('crack');
      };
      timers.current.push(setTimeout(fall, i * NEXT_CRACK));
    });
    const tidy = () => {
      workshop.repair();
      setMess(false);
    };
    timers.current.push(setTimeout(tidy, loose.length * NEXT_CRACK + PICK_UP));
    return undefined;
  };

  const [low, high] = successRange(company, craft);
  const last = company.reports.findLast((report) => report.outcome === 'lost')?.test;
  const costs = launchOffer(company, craft);
  const total = costs.launch + costs.control + (insured ? costs.insurance : 0);
  const risk = (how: TestStrength) => testRisk(company, craft, test, how);
  // A poor chance and a test that could still find out why: then the test is the golden thing.
  const canTest = tests.filter((one) => {
    const terms = isOpen(one) ? testOffer(company, craft, one) : 'done';
    return typeof terms !== 'string' && terms.price <= company.money;
  });
  const chance = (low + high) / 2;
  const deadline = company.contracts.find((one) => one.id === craft.contract)?.deadline ?? null;
  const first = canTest[0] && testOffer(company, craft, canTest[0]);
  // A fair chance is only worth a test if the client does not have to wait for it.
  const inTime =
    typeof first === 'object' && (deadline === null || costs.day + first.days <= deadline);
  const advised = canTest.length > 0 && (chance < POOR_CHANCE || (chance < GOOD_CHANCE && inTime));
  const surprise = troubleChance(company, craft);
  const send = useMemo(() => launch(craft.id, { insured }), [craft.id, insured]);
  const answer = act(company, send);
  const Send = advised ? SideButton : MainButton;
  const repairing = craft.stage === 'testing';
  const left = Math.max(1, (craft.until ?? company.day) - company.day);
  const paid = typeof offer !== 'string' && offer.price <= company.money;

  let says: string = craft.tests.length === tests.length ? text.allDone : words.untested;
  if (craft.lastTest && done) says = tell(craft.lastTest);
  else if (!done && craft.tests.length > 0) says = text.finds[test];
  if (why) says = refusalText(why);
  else if (!repairing && !answer.ok) {
    says =
      answer.why === 'not-enough-money'
        ? workshopText.short(price(total), price(company.money))
        : refusalText(answer.why);
  }
  const lent = clientLends(company, craft.contract, total, 'launch') ?? 0;
  if (!why && !repairing && answer.ok && lent > 0 && !craft.lastTest)
    says = shortText.lentLaunch(million(lent));
  const bad = why !== null || (!repairing && !answer.ok);

  return (
    <>
      <Label mission={mission} title={craftName(company, craft)} about={text.title}>
        <Dial low={low} high={high} label={whole((low + high) / 2)} />
        <p className="text-center">{text.chance}</p>
        <p className="text-center text-sm text-muted">{text.between(whole(low), whole(high))}</p>
        {surprise > 0 && (
          <p className="ws-surprise" data-high={surprise > 0.6 ? '' : undefined}>
            {words.surprise(whole(surprise))}
          </p>
        )}
      </Label>
      <Corner />
      <Tip about="bench" floats />
      <div className="ws-bottom">
        <Says
          mood={
            bad || (advised && craft.tests.length === 0)
              ? 'worried'
              : craft.lastTest?.broke
                ? 'worried'
                : 'happy'
          }
          bad={bad}
        >
          {says}
        </Says>
        <div className="ws-row ws-console land-sheet">
          <div className="ws-tests" role="tablist">
            {tests.map((one) => {
              const [over, shut] = [craft.tests.includes(one), !isOpen(one)];
              return (
                <button
                  key={one}
                  type="button"
                  role="tab"
                  aria-selected={one === test}
                  disabled={mess}
                  data-gold={
                    (advised && one === canTest[0] && !canTest.includes(test)) || undefined
                  }
                  onClick={() => setTest(one)}
                >
                  <span>{text.tests[one]}</span>
                  {over ? (
                    <Sign name="tick" className="size-5 text-go" />
                  ) : shut ? (
                    <Sign name="lock" />
                  ) : null}
                </button>
              );
            })}
          </div>
          <div className="ws-machine">
            {locked ? (
              <>
                <p className="font-medium">{text.lockedBy[test]}</p>
                <p className="text-muted">{last === test ? text.lastTime : text.finds[test]}</p>
                <div className="mt-2">
                  <SideButton onClick={() => open('build')}>{text.buildCentre}</SideButton>
                </div>
              </>
            ) : done ? (
              <>
                <p className="font-medium">{text.done}</p>
                <p className="text-muted">{text.finds[test]}</p>
              </>
            ) : (
              <>
                <p className="ws-what">
                  <span className="font-medium">{text.pull[test]}</span>
                  {typeof offer !== 'string' && (
                    <span className="text-muted">
                      {text.price(price(offer.price), workshopText.days(offer.days))}
                    </span>
                  )}
                </p>
                <Lever
                  key={test}
                  stage={stage}
                  test={test}
                  gold={advised && canTest.includes(test)}
                  disabled={!paid || mess}
                  onDone={run}
                />
                <p className="text-sm text-muted">
                  {!paid && typeof offer !== 'string'
                    ? text.tooDear(price(offer.price))
                    : `${last === test ? `${text.lastTime} ` : ''}${words.risk(risk('normal') > 0 ? price(risk('normal')) : null, price(risk('hard')))}`}
                </p>
              </>
            )}
          </div>
          <div className="ws-order">
            {repairing ? (
              <>
                <p className="mb-2">{text.repairs(workshopText.days(left))}</p>
                <MainButton
                  disabled={mess}
                  onClick={() => {
                    open(null);
                    runTime(true);
                  }}
                >
                  {text.wait}
                </MainButton>
              </>
            ) : (
              <>
                <label className="ws-insure">
                  <input
                    type="checkbox"
                    className="tick"
                    checked={insured}
                    onChange={(event) => setInsured(event.target.checked)}
                  />
                  <span>
                    {text.insure(price(costs.insurance))}
                    <span className="block text-sm text-muted">
                      {text.payout(price(costs.payout))}
                    </span>
                  </span>
                </label>
                <Send disabled={!answer.ok} onClick={() => doIt(send) && open(null)}>
                  {text.launch(price(total))}
                </Send>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

const name = (part: string) => partText(part).name;

/** What the last test has shown, in one breath. */
function tell({ found, broke, bill, replaced }: TestResult): string {
  const lines: string[] = [];
  if (found.length > 0)
    lines.push(text.fixed(found.map(({ kind }) => workshopText.found[kind] ?? kind)));
  // An older save does not know what it cost.
  if (broke && bill === undefined) lines.push(words.broken([name(broke)], price(0)));
  const parts = replaced ?? [];
  if (parts.length > 0 && bill) {
    const say = parts.every((part) => part === broke) ? words.broken : words.replaced;
    lines.push(say(parts.map(name), price(bill)));
  }
  return lines.length > 0 ? lines.join(' ') : text.nothing;
}

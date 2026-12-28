import { Tip } from '../agency/Tip.tsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { BODIES } from '../../data/company/bodies.ts';
import { findMission } from '../../data/company/missions.ts';
import { idea } from '../../game/company/answers.ts';
import { clientLends, legOf, restOf } from '../../game/company/contracts.ts';
import { check, needsFor, type Check, type Needs } from '../../game/company/design.ts';
import {
  choicesFor,
  draftOf,
  isKnown,
  keepDraft,
  withPart,
  withSupplier,
} from '../../game/company/draft.ts';
import { flightDay } from '../../game/company/flight.ts';
import { hallLimit } from '../../game/company/land.ts';
import { supplierOf } from '../../game/company/shop.ts';
import type { Contract, Draft } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { allOf, doIt, open, useAgency } from '../../state/agencyStore.ts';
import { changeText, lessonText, partText, refusalText } from '../../text/agency.ts';
import { adviceText } from '../../text/jobs.ts';
import { workshopText as text } from '../../text/workshop.ts';
import { shortText } from '../../text/money.ts';
import { playText } from '../../text/play.ts';
import { against, kg, metresPerSecond, million, monthDay, price, watts } from '../format.ts';
import { MainButton } from '../MainButton.tsx';
import { Steps } from '../agency/Lesson.tsx';
import { play } from '../agency/effects.ts';
import { jobName } from '../agency/names.ts';
import { useCompany } from '../agency/parts.tsx';
import { buildDesign, freshName, priceOfPlan } from '../agency/plan.ts';
import { Gauge, Says, Sign } from './pieces.tsx';
import { PartPanel } from './PartPanel.tsx';
import { type Choice, Tray } from './Tray.tsx';
import { useDrag } from './useDrag.ts';
import { Advice, Wish, WishGauges } from './Wishes.tsx';
import { Corner, Label, usePatchOnCrate } from './WorkshopScreen.tsx';

/** The three parts of the first satellite, in the order in which Toni asks for them. */
const FIRST: readonly Choice[] = [
  { spot: 'antenna', key: 'rod-antenna' },
  { spot: 'battery', key: 'small-battery' },
  { spot: 'panels', key: 'fixed-panels' },
];

/** Builds a satellite for one job: parts from the tray snap onto the body on the stand. */
export function Build({ stage, contract }: { stage: LandStage; contract: Contract }) {
  const company = useCompany();
  const lesson = company.reports.length === 0;
  const why = useAgency((s) => s.why);
  const leg = legOf(company, contract);
  const needs = useMemo(() => needsFor(contract, leg), [contract, leg]);
  const draft = draftOf(company, contract);
  /** What stood here when the player asked Toni for an idea. Another change needs another question. */
  const [asked, setAsked] = useState<{
    standing: string;
    help: ReturnType<typeof idea>;
    /** First he only says which side the trouble comes from, and then which parts he means. */
    parts: boolean;
  } | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const { workshop } = stage;

  const choices: readonly Choice[] = lesson ? FIRST : choicesFor(company, needs, draft);
  const fitted = ({ spot, key }: Choice) =>
    (spot === 'body' ? draft.body : draft.parts[spot]) === key;
  const next = lesson ? choices.find((one) => !fitted(one)) : undefined;
  const numbers = check(draft, needs, company);
  const [problem] = numbers.problems;
  const standing = JSON.stringify([draft.body, draft.parts, draft.suppliers]);
  const told = asked?.standing === standing ? asked : null;
  const help = told?.parts ? told.help : null;
  const hint =
    problem && !lesson && told
      ? told.parts
        ? hintOf(help, problem.problem)
        : sideOf(told.help, problem.problem)
      : null;
  const marked = next
    ? [next.key]
    : (help?.parts.filter((key) => choices.some((one) => one.key === key)) ?? []);

  const keep = useCallback(
    (change: (draft: Draft) => Draft) => {
      const { company: now } = useAgency.getState();
      if (now) doIt(keepDraft(contract.id, change(draftOf(now, contract))));
    },
    [contract],
  );
  const { ghost, dragged, begin } = useDrag(stage, (spot, key, stays) => {
    if (stays) {
      keep((now) => (now.parts[spot] === key ? now : withPart(now, spot, key)));
      if (!lesson) setChosen(spot);
    } else if (chosen === spot && spot !== 'body') {
      keep((now) => (now.parts[spot] === key ? withPart(now, spot, null) : now));
      setChosen(null);
    }
  });
  const fit = (choice: Choice) => {
    if (fitted(choice)) {
      play('tap');
      setChosen(chosen === choice.spot ? null : choice.spot);
      return;
    }
    play('grab', choice.key);
    workshop.hint(null, null);
    keep((now) => withPart(now, choice.spot, choice.key));
    // Who makes it is the next question, so the part opens by itself.
    if (!lesson) setChosen(choice.spot);
  };

  // The room shows what the draft says.
  const shown = JSON.stringify([draft.body, draft.parts]);
  const cargo = needs.cargo !== undefined;
  const fresh = useRef(true);
  useEffect(() => {
    const [body, parts] = JSON.parse(shown) as [string, Record<string, string>];
    if (fresh.current) workshop.clear();
    workshop.tell({ test: null });
    workshop.show({ body, parts, cargo }, fresh.current);
    fresh.current = false;
  }, [workshop, shown, cargo, fresh]);
  useEffect(() => {
    workshop.tell({ chosen });
    return () => {
      workshop.tell({ chosen: null });
    };
  }, [workshop, chosen]);
  const partOpen = chosen !== null;
  useEffect(() => {
    if (!partOpen) return undefined;
    // Escape closes the part first, and only then leaves the workshop.
    const press = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopImmediatePropagation();
      setChosen(null);
    };
    window.addEventListener('keydown', press, true);
    return () => window.removeEventListener('keydown', press, true);
  }, [partOpen]);
  const wanted = marked.filter((key) => {
    const spot = choices.find((one) => one.key === key)?.spot;
    return spot !== undefined && spot !== 'body' && draft.parts[spot] === undefined;
  });
  const ghosts = wanted.slice(0, 1).join();
  useEffect(() => {
    workshop.tell({ wanted: ghosts ? [ghosts] : [] });
    return () => {
      workshop.tell({ wanted: [] });
    };
  }, [workshop, ghosts]);
  useEffect(() => {
    const onPick = (spot: string | null) => {
      if (lesson) return;
      play('tap');
      setChosen((now) => (now === spot ? null : spot));
    };
    workshop.tell({ onPick });
    return () => {
      workshop.tell({ onPick: () => undefined });
    };
  }, [workshop, lesson]);
  usePatchOnCrate(stage, contract.mission);

  const bill = priceOfPlan(company, draft, draft.suppliers);
  const lent = clientLends(company, contract.id, bill.total, 'parts');
  const poor = lent === null;
  const order = () => {
    const made = buildDesign(draft, freshName(company, contract), contract.id, draft.suppliers);
    if (doIt(allOf(made, keepDraft(contract.id, null)))) open(null);
  };
  const tray = (
    <Tray
      stage={stage}
      choices={choices}
      fitted={fitted}
      makerOf={(spot) => supplierOf(draft.suppliers, spot)}
      marked={marked}
      locked={
        lesson ? choices.filter((one) => one !== next && !fitted(one)).map(({ key }) => key) : []
      }
      chosen={chosen}
      onGrab={(spot, key, x, y) => begin(spot, key, x, y, false)}
      onClick={(choice) => !(lesson && fitted(choice)) && fit(choice)}
      dragged={dragged}
    />
  );
  const picture = <img ref={ghost} alt="" className="ws-ghost" draggable={false} />;

  if (lesson) {
    const [line, button] = next
      ? (lessonText.design.parts[next.spot] ?? ['', ''])
      : [lessonText.design.done, lessonText.design.order(price(bill.total))];
    return (
      <>
        <div className="ws-corner-only">
          <Corner />
        </div>
        <section className="guide ws-bottom ws-lesson land-sheet" aria-live="polite">
          <Steps step="design" />
          <div className="ws-row">
            {tray}
            <div className="ws-order">
              <h1 className="text-xl">{line}</h1>
              <p className="text-muted">
                {next
                  ? text.lesson[next.spot]
                  : playText.frame(price(BODIES[draft.body]?.price ?? 0))}
              </p>
              {why && <p className="text-danger">{refusalText(why)}</p>}
              <div className="mt-3">
                <MainButton onClick={next ? () => fit(next) : order}>{button}</MainButton>
              </div>
            </div>
          </div>
        </section>
        {next && <Hand key={next.key} stage={stage} choice={next} busy={dragged} />}
        {picture}
      </>
    );
  }

  const rest = restOf(company, contract);
  const flies = flightDay(company, draft, bill.days, contract.deadline);
  const again = isKnown(company, contract, draft);
  const left = contract.deadline === null ? '' : text.job.left(contract.deadline - company.day);
  return (
    <>
      <Label
        mission={contract.mission}
        title={jobName(contract)}
        about={[left, text.job.pays(million(rest))].filter(Boolean).join(', ')}
      >
        <Wish contract={contract} leg={findMission(contract.mission).legs?.[leg]?.key} />
        <Gauges numbers={numbers} draft={draft} needs={needs} most={hallLimit(company)} />
        {needs.cargo && (
          <p className="mt-3 text-sm text-muted">{text.job.client(kg(needs.cargo.mass))}</p>
        )}
      </Label>
      <Corner />
      <Tip about="workshop" floats />
      <Makers stage={stage} draft={draft} />
      {chosen !== null && (
        <PartPanel
          draft={draft}
          spot={chosen}
          altitude={needs.altitude}
          pictures={workshop.pictures}
          onSupplier={(supplier) => keep((now) => withSupplier(now, chosen, supplier))}
          onAll={() =>
            keep((now) => {
              const supplier = supplierOf(now.suppliers, chosen);
              const spots = ['body', ...Object.keys(now.parts)];
              return {
                ...now,
                suppliers: Object.fromEntries(spots.map((spot) => [spot, supplier])),
              };
            })
          }
          onOff={() => {
            keep((now) => withPart(now, chosen, null));
            setChosen(null);
          }}
          onClose={() => setChosen(null)}
        />
      )}
      <div className="ws-bottom">
        {why ? (
          <Says mood="worried" bad>
            {refusalText(why)}
          </Says>
        ) : problem && Object.keys(draft.parts).length === 0 && hint === null ? (
          <Says>{text.empty}</Says>
        ) : problem ? (
          <Advice
            problem={problem.problem}
            hint={hint}
            first={company.drafts?.[String(contract.id)] === undefined}
            more={
              told !== null &&
              !told.parts &&
              told.help !== null &&
              problem.problem in playText.hints
            }
            onAsk={() => {
              play('tap');
              setAsked({
                standing,
                help: told?.help ?? idea(company, needs, draft),
                // Something that is missing has no side to begin with, so he names it at once.
                parts: told !== null || !(problem.problem in playText.hints),
              });
            }}
          />
        ) : poor ? (
          <Says mood="worried" bad>
            {text.short(price(bill.total), price(company.money))}
          </Says>
        ) : (
          <Says mood="happy">
            {lent ? shortText.lentParts(million(lent)) : again ? text.again : text.fits(bill.days)}
          </Says>
        )}
        <div className="ws-row land-sheet">
          {tray}
          <div className="ws-order">
            {Object.keys(draft.parts).length > 0 && (
              <Flies day={flies} deadline={contract.deadline} />
            )}
            <MainButton onClick={order} disabled={problem !== undefined || poor}>
              {(again ? text.buildAgain : text.build)(price(bill.total))}
            </MainButton>
          </div>
        </div>
      </div>
      {picture}
    </>
  );
}

/** Where the trouble comes from, in one sentence. Whoever wants to think goes on from here. */
const sideOf = (help: ReturnType<typeof idea>, problem: string): string =>
  help === null ? adviceText.none : (playText.hints[problem] ?? hintOf(help, problem));

/** Toni's idea in one sentence. The parts that he means light up in the tray as well. */
function hintOf(help: ReturnType<typeof idea>, problem: string): string {
  if (problem === 'second-hand') return changeText('new-parts');
  if (!help) return adviceText.none;
  if (help.cheaper) return adviceText.cheaper;
  return help.parts.length > 0
    ? adviceText.use(help.parts.map((key) => partText(key).name))
    : adviceText.less;
}

/** When it would fly, and whether the client can wait that long. */
function Flies({ day, deadline }: { day: number; deadline: number | null }) {
  const spare = deadline === null ? null : deadline - day;
  return (
    <p className="ws-flies" data-late={spare !== null && spare < 0 ? '' : undefined}>
      {playText.flies(monthDay(day))}
      {spare !== null && <b>{playText.spare(spare)}</b>}
    </p>
  );
}

function Gauges({
  numbers,
  draft,
  needs,
  most,
}: {
  numbers: Check;
  draft: Draft;
  needs: Needs;
  /** kg that the hall can lift. */
  most: number;
}) {
  const { mass, power, battery, deltaV } = numbers;
  const limit = Math.min(BODIES[draft.body]?.limit ?? 0, most, needs.most ?? Infinity);
  const over = against(mass, limit);
  const used = against(power.uses, power.makes);
  const drained = against(battery.needs, battery.has);
  const { of, needs: asks, weight, day, night, fuel } = text.gauges;
  return (
    <div className="ws-gauges">
      <Gauge
        sign="weight"
        name={limit === needs.most ? adviceText.gauges.seat : weight}
        value={of(over[0], `${over[1]} kg`)}
        share={mass / limit}
        state={mass > limit ? 'bad' : 'good'}
      />
      <Gauge
        sign="day"
        name={day}
        value={power.makes > 0 ? of(used[0], `${used[1]} W`) : asks(watts(Math.round(power.uses)))}
        share={power.makes > 0 ? power.uses / power.makes : 0}
        state={power.makes === 0 ? 'open' : power.uses > power.makes ? 'bad' : 'good'}
      />
      <Gauge
        sign="night"
        name={needs.dark ? adviceText.hours(String(needs.dark)) : night}
        value={
          battery.has > 0
            ? of(drained[0], `${drained[1]} Wh`)
            : asks(`${String(Math.round(battery.needs))} Wh`)
        }
        share={battery.has > 0 ? battery.needs / battery.has : 0}
        state={battery.has === 0 ? 'open' : battery.needs > battery.has ? 'bad' : 'good'}
      />
      {needs.deltaV > 0 && (
        <Gauge
          sign="fuel"
          name={fuel}
          value={
            deltaV > 0
              ? of(String(Math.round(deltaV)), metresPerSecond(needs.deltaV))
              : asks(metresPerSecond(needs.deltaV))
          }
          share={deltaV / needs.deltaV}
          state={deltaV === 0 ? 'open' : deltaV < needs.deltaV ? 'bad' : 'good'}
        />
      )}
      <WishGauges numbers={numbers} needs={needs} />
    </div>
  );
}

/** Moves a mark away from the middle for what sits all around the satellite, in window heights. */
const ASIDE: Readonly<Record<string, readonly [number, number]>> = {
  body: [0, 0.13],
  panels: [0.21, -0.02],
};

/** A small mark on every part that does not come from the usual maker. It follows the satellite. */
function Makers({ stage, draft }: { stage: LandStage; draft: Draft }) {
  const box = useRef<HTMLDivElement>(null);
  const marks = Object.entries({ body: draft.body, ...draft.parts }).flatMap(([spot, key]) => {
    const maker = supplierOf(draft.suppliers, spot);
    return maker === 'standard' ? [] : [{ spot, key, maker }];
  });
  const some = marks.length > 0;
  useEffect(() => {
    if (!some) return undefined;
    let frame = 0;
    const follow = () => {
      for (const mark of box.current?.children ?? []) {
        if (!(mark instanceof HTMLElement)) continue;
        const { spot = '', key = '' } = mark.dataset;
        const { x, y } = stage.workshop.screenOf(spot, key);
        const [right, down] = ASIDE[spot] ?? [0, 0];
        const high = window.innerHeight;
        mark.style.transform = `translate(${String(x + right * high)}px, ${String(y + down * high)}px)`;
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [stage, some]);
  return (
    <div ref={box} className="ws-makers" aria-hidden="true">
      {marks.map(({ spot, key, maker }) => (
        <span key={spot} data-spot={spot} data-key={key}>
          <span data-supplier={maker}>
            <Sign name={maker} className="size-4" />
          </span>
        </span>
      ))}
    </div>
  );
}

/** A hand that shows once, twice, again and again how a card is dragged to its place. */
function Hand({
  stage,
  choice: { spot, key },
  busy,
}: {
  stage: LandStage;
  choice: Choice;
  busy: RefObject<boolean>;
}) {
  const hand = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const place = () => {
      const element = hand.current;
      const card = document.querySelector(`[data-part="${key}"]`)?.getBoundingClientRect();
      if (!element || !card) return;
      const to = stage.workshop.screenOf(spot, key);
      const from = { x: card.left + card.width / 2, y: card.top + card.height * 0.4 };
      element.style.left = `${String(from.x)}px`;
      element.style.top = `${String(from.y)}px`;
      element.style.setProperty('--to-x', `${String(to.x - from.x)}px`);
      element.style.setProperty('--to-y', `${String(to.y - from.y)}px`);
      element.hidden = busy.current;
    };
    const timer = setInterval(place, 250);
    place();
    return () => clearInterval(timer);
  }, [stage, spot, key, busy]);
  return (
    <div ref={hand} className="ws-hand" aria-hidden="true">
      <svg viewBox="0 0 40 44">
        <path d="M14 26V8a3.500 3.500 0 017 0v11l10 2.500c3 .8 4.500 3 4 6l-1.500 8c-.6 3.500-3 5.500-6.500 5.500h-6c-2.500 0-4.500-1-6-3l-8-10.500c-2-3 1.500-6 4-4z" />
      </svg>
    </div>
  );
}

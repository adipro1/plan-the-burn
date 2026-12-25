import { useState } from 'react';
import { BUILDINGS } from '../../data/company/buildings.ts';
import { saleValue, sellBuilding, upgrade, winsOf } from '../../game/company/land.ts';
import type { Building, BuildingKind, Level } from '../../game/company/state.ts';
import { chapterOf, hangarOf } from '../../game/company/rocket/hangar.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { agencyText, buildingText } from '../../text/agency.ts';
import { levelText as text } from '../../text/levels.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { million, monthDay } from '../format.ts';
import { rocketAction, rocketName, rocketWords } from './rocketSteps.ts';
import { bestOf, gains, type Growth, growthOf } from './growth.ts';
import { Sheet, Small, useCompany, WorkBar } from './parts.tsx';

/** The building as it stands on the land, taken with `scripts/photograph-buildings.mjs`. */
export function BuildingPicture({ kind, level }: { kind: BuildingKind; level: number }) {
  // The pad looks the same at every size.
  const size = kind === 'pad' ? 1 : Math.max(1, level);
  return (
    <img
      src={`${import.meta.env.BASE_URL}land/pictures/${kind}-${String(size)}.webp`}
      alt=""
      width={480}
      height={300}
      className="building-picture"
    />
  );
}

/** The level as three pips. The one that is being built blinks. */
export function Pips({ level, working = false }: { level: number; working?: boolean }) {
  return (
    <span className="pips" aria-hidden="true">
      {[1, 2, 3].map((one) => (
        <i
          key={one}
          data-on={one <= level || undefined}
          data-working={(working && one === level + 1) || undefined}
        />
      ))}
    </span>
  );
}

/** The sign for something that can be enlarged now. */
export function GrowthMark() {
  return (
    <svg viewBox="0 0 20 20" className="growth-mark" aria-hidden="true">
      <circle cx="10" cy="10" r="10" />
      <path d="M5.500 9.800L10 5.300l4.500 4.500M5.500 14.800L10 10.300l4.500 4.500" />
    </svg>
  );
}

/** Beside the name of a screen: the building that it belongs to, and the way to make it larger. */
export function LevelTag({ kind }: { kind: BuildingKind }) {
  const company = useCompany();
  const building = bestOf(company, kind);
  if (!building) return null;
  const growth = growthOf(company, building);
  const possible = growth !== null && growth.locked === null && building.works === null;
  const { name } = buildingText(kind);
  return (
    <button
      type="button"
      className="level-tag"
      aria-label={text.tagLabel(name, building.level, possible)}
      title={possible ? `${text.enlarge}: ${name}` : name}
      onClick={() => open('build', { plot: building.plot })}
    >
      <Pips level={building.level} working={building.works !== null} />
      {text.of(text.short[kind] ?? name, building.level)}
      {possible && <GrowthMark />}
    </button>
  );
}

/** A building that already stands: what it does, what the next level brings, and its price. */
export function Standing({ building }: { building: Building }) {
  const company = useCompany();
  const { kind, level, works } = building;
  const { name, text: about } = buildingText(kind);
  const growth = growthOf(company, building);
  // Without it nothing could be built any more.
  const onlyHall =
    kind === 'hall' && company.buildings.filter((one) => one.kind === kind).length < 2;
  return (
    <Sheet back title={name}>
      <p className="-mt-1 mb-4 text-muted">
        {kind === 'hall' && chapterOf(company) > 1 ? text.hallAbout : about}
      </p>
      {level === 0 || !growth ? (
        <Alone kind={kind} level={level || 1} working={works !== null} />
      ) : (
        <Compared kind={kind} level={level} growth={growth} working={works !== null} />
      )}
      {works && (
        <Works
          left={works.ready - company.day}
          days={BUILDINGS[kind][works.level].days}
          opens={level > 0}
        />
      )}
      {kind === 'pad' && <OnPad />}
      {!works && !growth && (
        <p className="mt-4 text-muted">
          {kind === 'pad' && level < 2 ? text.padLater : text.highest}
        </p>
      )}
      {!works && growth && <Offer building={building} growth={growth} />}
      {!onlyHall && <Sell building={building} />}
    </Sheet>
  );
}

/** A rocket that stands on the pad can fly right from here. Its engines may be on the stand. */
function OnPad() {
  const company = useCompany();
  const { rocket } = hangarOf(company);
  if (rocket?.stage === 'firing' && rocket.until !== null)
    return (
      <div className="mt-4">
        <p className="font-bold">{chapterTwoText.waits.firing(rocketName(company))}</p>
        <WorkBar name={`wait firing ${String(rocket.id)}`} until={rocket.until}>
          {chapterTwoText.waits.fired(monthDay(rocket.until))}
        </WorkBar>
      </div>
    );
  if (rocket?.stage !== 'pad') return null;
  const words = rocketWords({ kind: 'launch' }, company);
  const go = rocketAction({ kind: 'launch' }, company);
  if (!words || !go) return null;
  return (
    <div className="mt-4">
      <p className="mb-3 font-bold">{words.text}</p>
      <MainButton onClick={go}>{words.button}</MainButton>
    </div>
  );
}

/** Nobody sells by accident: a quiet line at the end that asks once more. */
function Sell({ building }: { building: Building }) {
  const [asking, setAsking] = useState(false);
  const { sell, sure, yes, no } = agencyText.build;
  if (!asking)
    return (
      <button type="button" className="sell-quiet" onClick={() => setAsking(true)}>
        {sell}
      </button>
    );
  return (
    <div className="well mt-8" ref={(element) => element?.scrollIntoView({ block: 'end' })}>
      <p>{sure(million(saleValue(building)))}</p>
      <div className="mt-3 flex gap-3">
        <Small onClick={() => doIt(sellBuilding(building.id)) && open(null)}>{yes}</Small>
        <Small onClick={() => setAsking(false)}>{no}</Small>
      </div>
    </div>
  );
}

/** A building that is new, or as large as it gets, has nothing to be compared with. */
function Alone({ kind, level, working }: { kind: BuildingKind; level: Level; working: boolean }) {
  return (
    <>
      <BuildingPicture kind={kind} level={level} />
      <p className="mt-3 flex items-center gap-2 font-bold">
        <Pips level={working ? 0 : level} working={working} />
        {text.tag(level)}
      </p>
      <dl className="mt-2 grid gap-1.5">
        {gains(kind, level, chapterOf(useCompany())).map(({ name, value }) => (
          <div key={name} className="flex justify-between gap-4">
            <dt className="text-muted">{name}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/** Now and then, side by side. Only what changes stands out. */
function Compared({
  kind,
  level,
  growth,
  working,
}: {
  kind: BuildingKind;
  level: Level;
  growth: Growth;
  working: boolean;
}) {
  const chapter = chapterOf(useCompany());
  const now = gains(kind, level, chapter);
  const then = gains(kind, growth.level, chapter);
  const later = growth.locked === 'chapter-not-open';
  return (
    <table className="levels" data-later={later || undefined}>
      <thead>
        <tr>
          <th scope="col">
            <BuildingPicture kind={kind} level={level} />
            <span className="levels-name">
              <Pips level={level} />
              {text.tag(level)}
            </span>
          </th>
          <th scope="col">
            <BuildingPicture kind={kind} level={growth.level} />
            {later && <span className="levels-later">{text.chapter(growth.needs.chapter)}</span>}
            <span className="levels-name">
              <Pips level={working ? level : growth.level} working={working} />
              {text.tag(growth.level)}
            </span>
          </th>
        </tr>
      </thead>
      {now.map(({ name, value }, at) => (
        <tbody key={name}>
          <tr>
            <th scope="rowgroup" colSpan={2}>
              {name}
            </th>
          </tr>
          <tr>
            <td>{value}</td>
            <td data-better={(at < now.length - 1 && then[at]?.value !== value) || undefined}>
              {then[at]?.value}
            </td>
          </tr>
        </tbody>
      ))}
    </table>
  );
}

function Works({ left, days, opens }: { left: number; days: number; opens: boolean }) {
  return (
    <div className="mt-4">
      <p className="flex justify-between gap-4">
        <b>{text.opens(left)}</b>
        {opens && <span className="text-muted">{text.meanwhile}</span>}
      </p>
      <div className="work-bar mt-2" role="presentation">
        <div style={{ width: `${String(Math.max(2, 100 * (1 - left / days)))}%` }} />
      </div>
    </div>
  );
}

/** The price of the next level, or what is in the way. */
function Offer({ building, growth }: { building: Building; growth: Growth }) {
  const company = useCompany();
  const { locked, needs, cost, days, short, left, wise } = growth;
  if (locked === 'chapter-not-open')
    return <p className="mt-4">{text.chapterText(needs.chapter)}</p>;
  if (locked === 'more-wins') {
    const have = winsOf(company);
    return (
      <div className="mt-4 flex items-center gap-3">
        <Wish have={have} count={needs.wins} />
        <p className="leading-snug">
          {text.wins(needs.wins)}
          <span className="block text-muted">{text.haveWins(have)}</span>
        </p>
      </div>
    );
  }
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      {short > 0 || wise ? (
        <MainButton disabled={short > 0} onClick={() => doIt(upgrade(building.id))}>
          {text.buy(million(cost))}
        </MainButton>
      ) : (
        // It can be paid, but it would leave too little to live on.
        <SideButton onClick={() => doIt(upgrade(building.id))}>
          {text.buy(million(cost))}
        </SideButton>
      )}
      <p className={short > 0 ? 'text-danger' : 'text-muted'}>
        {short > 0 ? text.tooDear(million(short)) : text.terms(days)}
        {short === 0 && (
          <span className={wise ? 'block' : 'block font-semibold text-foil'}>
            {text.leaves(million(left))}
          </span>
        )}
      </p>
    </div>
  );
}

/** How far a wish is: one mark for each thing that somebody wants to see. */
export function Wish({ have, count }: { have: number; count: number }) {
  return (
    <span className="seen-marks" aria-hidden="true">
      {Array.from({ length: count }, (_, at) => (
        <svg key={at} viewBox="0 0 20 20" data-on={at < have || undefined}>
          <circle cx="10" cy="10" r="8.500" />
          {at < have && <path d="M5.800 10.400l2.900 2.900 5.500-6" />}
        </svg>
      ))}
    </span>
  );
}

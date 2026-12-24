import { useState } from 'react';
import { BUILDINGS, OPENS } from '../../data/company/buildings.ts';
import { LAST_CHAPTER } from '../../data/company/technologies.ts';
import {
  buyPlot,
  landForSale,
  placeBuilding,
  saleValue,
  sellBuilding,
  upgrade,
} from '../../game/company/land.ts';
import { nextStep } from '../../game/company/guide.ts';
import type { Building, BuildingKind, Level } from '../../game/company/state.ts';
import { doIt, open, useAgency } from '../../state/agencyStore.ts';
import { agencyText, buildingText } from '../../text/agency.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { million, pay } from '../format.ts';
import { Heading, More, Sheet, Small, useCompany } from './parts.tsx';

const text = agencyText.build;
const KINDS = (Object.keys(BUILDINGS) as BuildingKind[]).filter(
  // The ground station only matters from chapter 2 on.
  (kind) => (OPENS[kind] ?? 1) <= LAST_CHAPTER && kind !== 'station',
);

export function BuildSheet({ visit }: { visit: (plot: number) => void }) {
  const company = useCompany();
  const plot = useAgency((s) => s.plot);
  const standing = company.buildings.find((one) => one.plot === plot);
  if (standing) return <Standing key={standing.id} building={standing} />;
  const step = nextStep(company);
  const suggested = step.kind === 'build' ? step.building : null;
  // The suggested one first, and a second one of a kind last.
  const rank = (kind: BuildingKind) =>
    kind === suggested ? 0 : company.buildings.some((one) => one.kind === kind) ? 2 : 1;
  const kinds = KINDS.toSorted((x, y) => rank(x) - rank(y));
  const price = landForSale(company)[0]?.price ?? null;
  const place = (kind: BuildingKind) => {
    if (plot !== null) {
      if (doIt(placeBuilding(kind, plot))) open(null);
    } else if (company.buildings.length >= company.plots) useAgency.setState({ why: 'plot-taken' });
    else if (company.money < BUILDINGS[kind][1].cost)
      useAgency.setState({ why: 'not-enough-money' });
    else open(null, { placing: kind });
  };
  return (
    <Sheet icon="build" title={agencyText.screens.build}>
      <ul className="building-cards">
        {kinds.map((kind) => {
          const { name, text: about } = buildingText(kind);
          const { cost, days } = BUILDINGS[kind][1];
          const best = kind === suggested;
          const owned = company.buildings.some((one) => one.kind === kind);
          return (
            <li key={kind} className="card building-card" data-best={best || undefined}>
              <BuildingPicture kind={kind} level={1} />
              <div className="building-card-text">
                <p className="text-lg leading-tight font-bold">{name}</p>
                {(best || !owned) && <p className="mt-1 leading-snug">{about}</p>}
                <p className="mt-1 mb-3 text-muted">{text.cost(million(cost), days)}</p>
                <div className="mt-auto">
                  {best ? (
                    <MainButton onClick={() => place(kind)}>{text.place}</MainButton>
                  ) : (
                    <Small onClick={() => place(kind)}>{text.place}</Small>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {price !== null && (
        <SideButton onClick={() => doIt(buyPlot())}>{text.buy(million(price))}</SideButton>
      )}
      {company.buildings.length > 0 && (
        <More label={text.yours}>
          <ul>
            {company.buildings.map((one) => (
              <li key={one.id} className="flex items-center justify-between gap-4 py-1.5">
                <span>
                  {buildingText(one.kind).name}{' '}
                  <span className="text-muted">
                    {one.works
                      ? agencyText.building(one.works.ready - company.day)
                      : agencyText.level(one.level)}
                  </span>
                </span>
                <Small
                  onClick={() => {
                    open('build', { plot: one.plot });
                    visit(one.plot);
                  }}
                >
                  {text.change}
                </Small>
              </li>
            ))}
          </ul>
        </More>
      )}
    </Sheet>
  );
}

/** The building as it stands on the land, taken with `scripts/photograph-buildings.mjs`. */
function BuildingPicture({ kind, level }: { kind: BuildingKind; level: number }) {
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

/** A building that already stands: make it bigger or sell it. */
export function Standing({ building }: { building: Building }) {
  const company = useCompany();
  const [selling, setSelling] = useState(false);
  const { name, text: about } = buildingText(building.kind);
  const { level, works } = building;
  const info = level === 0 ? null : BUILDINGS[building.kind][level];
  const next = level < 3 ? BUILDINGS[building.kind][(level + 1) as Level] : null;
  return (
    <Sheet title={name}>
      <BuildingPicture kind={building.kind} level={level} />
      <p className="mt-4">{about}</p>
      {info && (
        <p className="mt-2 text-muted">
          {`${agencyText.level(level)}. ${text.rooms[building.kind](info.room)}`}
        </p>
      )}
      {works && <p className="mt-4">{text.works(works.ready - company.day)}</p>}
      {!works && next && (
        <>
          <Heading>{text.larger}</Heading>
          <BuildingPicture kind={building.kind} level={level + 1} />
          <p className="mt-3">{text.rooms[building.kind](next.room)}</p>
          <p className="text-muted">
            {text.cost(million(next.cost), next.days)}, {text.upkeep(pay(next.upkeep))}
          </p>
          <div className="mt-3">
            <SideButton onClick={() => doIt(upgrade(building.id))}>{text.upgrade}</SideButton>
          </div>
        </>
      )}
      <div className="mt-8">
        <Small
          onClick={() => {
            if (!selling) setSelling(true);
            else if (doIt(sellBuilding(building.id))) open(null);
          }}
        >
          {selling ? text.sure : text.sell(million(saleValue(building)))}
        </Small>
      </div>
    </Sheet>
  );
}

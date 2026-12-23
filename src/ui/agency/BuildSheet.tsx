import { useState } from 'react';
import { BUILDINGS, OPENS } from '../../data/company/buildings.ts';
import { LAST_CHAPTER } from '../../data/company/technologies.ts';
import { HOME } from '../../data/land.ts';
import {
  buyPlot,
  nextPlotPrice,
  placeBuilding,
  saleValue,
  sellBuilding,
  upgrade,
} from '../../game/company/land.ts';
import { nextStep } from '../../game/company/guide.ts';
import type { Building, BuildingKind, Company, Level } from '../../game/company/state.ts';
import { doIt, open, useAgency } from '../../state/agencyStore.ts';
import { agencyText, buildingText } from '../../text/agency.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { million } from '../format.ts';
import { Heading, Row, Sheet, Small, useCompany } from './parts.tsx';

const text = agencyText.build;
const KINDS = (Object.keys(BUILDINGS) as BuildingKind[]).filter(
  (kind) => (OPENS[kind] ?? 1) <= LAST_CHAPTER,
);

/** The plot a building goes to if the player has not chosen one: its own place, or a free one. */
function freePlot(company: Company, kind: BuildingKind): number | null {
  const free = (plot: number) => !company.buildings.some((one) => one.plot === plot);
  const home = kind === 'hall' || kind === 'office' ? HOME[kind] : null;
  if (home !== null && free(home)) return home;
  const kept = Object.values(HOME) as number[];
  const all = Array.from({ length: company.plots }, (_, plot) => plot).filter(free);
  return all.find((plot) => !kept.includes(plot)) ?? all[0] ?? null;
}

export function BuildSheet({ visit }: { visit: (plot: number) => void }) {
  const company = useCompany();
  const plot = useAgency((s) => s.plot);
  const standing = company.buildings.find((one) => one.plot === plot);
  if (standing) return <Standing key={standing.id} building={standing} />;
  const step = nextStep(company);
  const suggested = step.kind === 'build' ? step.building : null;
  const kinds = KINDS.toSorted((x, y) => Number(y === suggested) - Number(x === suggested));
  const price = nextPlotPrice(company);
  const place = (kind: BuildingKind) => {
    const where = plot ?? freePlot(company, kind);
    if (where === null) return useAgency.setState({ why: 'plot-taken' });
    if (doIt(placeBuilding(kind, where))) open(null);
    return undefined;
  };
  return (
    <Sheet title={plot === null ? agencyText.screens.build : agencyText.plot(plot)}>
      {plot === null && company.buildings.length > 0 ? (
        <>
          <Heading>{text.yours}</Heading>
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
          <Heading>{text.more}</Heading>
        </>
      ) : (
        <p>{text.text}</p>
      )}
      <ul className="mt-4">
        {kinds.map((kind) => {
          const { name, text: about } = buildingText(kind);
          const { cost, days, upkeep, room } = BUILDINGS[kind][1];
          const have = company.buildings.some((one) => one.kind === kind);
          const next = kind === suggested;
          return (
            <Row key={kind}>
              <p className="text-lg font-medium">{name}</p>
              <p className="text-muted">{about}</p>
              <p className="mt-1">{text.rooms[kind](room)}</p>
              <p className="mt-1 text-sm text-muted">
                {text.cost(million(cost), days, million(upkeep))}
                {have && `. ${text.have}`}
              </p>
              <div className="mt-3">
                {next ? (
                  <MainButton onClick={() => place(kind)}>{text.place}</MainButton>
                ) : (
                  <Small onClick={() => place(kind)}>{text.place}</Small>
                )}
              </div>
            </Row>
          );
        })}
      </ul>
      <Heading>{text.land}</Heading>
      {price === null ? (
        <p>{text.noLand}</p>
      ) : (
        <SideButton onClick={() => doIt(buyPlot())}>{text.buy(million(price))}</SideButton>
      )}
    </Sheet>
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
      <p>{about}</p>
      {info && (
        <p className="mt-2 text-muted">
          {`${agencyText.level(level)}. ${text.rooms[building.kind](info.room)}`}
        </p>
      )}
      {works && <p className="mt-4">{text.works(works.level, works.ready - company.day)}</p>}
      {!works && next && (
        <>
          <Heading>{text.upgrade(level + 1)}</Heading>
          <p>{text.rooms[building.kind](next.room)}</p>
          <p className="text-muted">
            {text.cost(million(next.cost), next.days, million(next.upkeep))}
          </p>
          <div className="mt-3">
            <SideButton onClick={() => doIt(upgrade(building.id))}>
              {text.upgrade(level + 1)}
            </SideButton>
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

import { useEffect, useState } from 'react';
import { BUILDINGS, OPENS } from '../../data/company/buildings.ts';
import { LAST_CHAPTER } from '../../data/company/technologies.ts';
import { landForSale, ownPlots, placeBuilding, type PlotOffer } from '../../game/company/land.ts';
import { nextStep } from '../../game/company/guide.ts';
import type { Building, BuildingKind } from '../../game/company/state.ts';
import { doIt, open, useAgency } from '../../state/agencyStore.ts';
import { useLand } from '../../state/landStore.ts';
import { agencyText, buildingText } from '../../text/agency.ts';
import { levelText } from '../../text/levels.ts';
import { MainButton } from '../MainButton.tsx';
import { million } from '../format.ts';
import { growthOf } from './growth.ts';
import { LandDeal, OfferCard, PlotStrip } from './LandDeal.tsx';
import { BuildingPicture, GrowthMark, Pips, Standing } from './Standing.tsx';
import { Heading, More, Sheet, Small, useCompany } from './parts.tsx';

const text = agencyText.build;
const KINDS = (Object.keys(BUILDINGS) as BuildingKind[]).filter(
  // The ground station only matters from chapter 2 on.
  (kind) => (OPENS[kind] ?? 1) <= LAST_CHAPTER && kind !== 'station',
);

export function BuildSheet({ visit }: { visit: (plot: number) => void }) {
  const company = useCompany();
  const plot = useAgency((s) => s.plot);
  const [bought, setBought] = useState<PlotOffer | null>(null);
  // Other screens lead here as well, and then the view goes along.
  useEffect(() => {
    if (plot !== null && useLand.getState().place !== plot) visit(plot);
  }, [plot, visit]);
  const standing = company.buildings.find((one) => one.plot === plot);
  if (standing) return <Standing key={standing.id} building={standing} />;
  if (plot !== null && (bought?.plot === plot || !ownPlots(company).includes(plot)))
    return <LandDeal key={plot} plot={plot} bought={bought} onBuy={setBought} />;
  return plot === null ? <Overview /> : <Empty plot={plot} />;
}

/** A free plot, and what could stand there. */
function Empty({ plot }: { plot: number }) {
  return (
    <Sheet icon="build" title={text.here}>
      <Choice place={(kind) => doIt(placeBuilding(kind, plot)) && open(null)} />
    </Sheet>
  );
}

/** All that the agency has built, and what could come next. */
function Overview() {
  const company = useCompany();
  const free = company.plots - company.buildings.length;
  const [offer] = landForSale(company);
  const suggested = nextStep(company).kind === 'build';
  const missing = KINDS.filter((kind) => !company.buildings.some((one) => one.kind === kind));
  const mine = company.buildings.length > 0 && (
    <section className="mt-6">
      <Heading>{levelText.yours}</Heading>
      <ul className="grid gap-2">
        {company.buildings.map((one) => (
          <li key={one.id}>
            <Mine building={one} />
          </li>
        ))}
      </ul>
    </section>
  );
  const place = (kind: BuildingKind) => {
    if (company.money < BUILDINGS[kind][1].cost) useAgency.setState({ why: 'not-enough-money' });
    else open(null, { placing: kind });
  };
  return (
    <Sheet icon="build" title={agencyText.screens.build}>
      <PlotStrip />
      {free > 0 ? (
        <>
          {!suggested && mine}
          {(missing.length > 0 || suggested) && !suggested && <Heading>{levelText.fresh}</Heading>}
          <Choice place={place} />
          {suggested && mine}
        </>
      ) : (
        <>
          {offer && <OfferCard offer={offer} calls />}
          {mine}
          {missing.length > 0 && (
            <>
              <Heading>{levelText.noRoom}</Heading>
              <ul className="waiting-buildings">
                {missing.map((kind) => (
                  <li key={kind} title={buildingText(kind).text}>
                    <BuildingPicture kind={kind} level={1} />
                    {buildingText(kind).name}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      {free > 0 && offer && (
        <div className="mt-6">
          <OfferCard offer={offer} />
        </div>
      )}
    </Sheet>
  );
}

/** The buildings that can be built. A second one of a kind is seldom what anybody needs. */
function Choice({ place }: { place: (kind: BuildingKind) => void }) {
  const company = useCompany();
  const step = nextStep(company);
  const suggested = step.kind === 'build' || step.kind === 'land' ? step.building : null;
  const has = (kind: BuildingKind) => company.buildings.some((one) => one.kind === kind);
  const fresh = KINDS.filter((kind) => !has(kind) || kind === suggested).toSorted(
    (x, y) => Number(y === suggested) - Number(x === suggested),
  );
  const second = KINDS.filter((kind) => !fresh.includes(kind));
  return (
    <>
      <ul className="building-cards">
        {fresh.map((kind) => {
          const { name, text: about } = buildingText(kind);
          const { cost, days } = BUILDINGS[kind][1];
          const best = kind === suggested;
          return (
            <li key={kind} className="card building-card" data-best={best || undefined}>
              <BuildingPicture kind={kind} level={1} />
              <div className="building-card-text">
                <p className="text-lg leading-tight font-bold">{name}</p>
                <p className="mt-1 leading-snug">{about}</p>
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
      {second.length > 0 && (
        <More label={levelText.second}>
          <ul>
            {second.map((kind) => (
              <li key={kind} className="flex items-center justify-between gap-4 py-1.5">
                <span>
                  {buildingText(kind).name}{' '}
                  <span className="text-muted">
                    {text.cost(million(BUILDINGS[kind][1].cost), BUILDINGS[kind][1].days)}
                  </span>
                </span>
                <Small onClick={() => place(kind)}>{text.place}</Small>
              </li>
            ))}
          </ul>
        </More>
      )}
    </>
  );
}

/** One line of the list: what stands there, how large it is, and whether it can grow now. */
function Mine({ building }: { building: Building }) {
  const company = useCompany();
  const { kind, level, works } = building;
  const growth = growthOf(company, building);
  return (
    <button
      type="button"
      className="card own-building"
      onClick={() => open('build', { plot: building.plot })}
    >
      <BuildingPicture kind={kind} level={level} />
      <span className="grid min-w-0 flex-1 gap-1">
        <span className="font-bold">{buildingText(kind).name}</span>
        <span className="flex items-center gap-2 text-muted">
          <Pips level={level} working={works !== null} />
          {works ? levelText.opens(works.ready - company.day) : levelText.tag(level)}
        </span>
      </span>
      {growth && !works && growth.locked === null && (
        <span className="own-building-grow" data-ready={growth.ready || undefined}>
          {growth.ready && <GrowthMark />}
          {growth.ready ? levelText.enlarge : million(growth.cost)}
        </span>
      )}
    </button>
  );
}

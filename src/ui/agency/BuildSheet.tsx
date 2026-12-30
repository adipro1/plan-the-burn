import { stepAmong } from '../../game/company/options.ts';
import { useEffect, useState } from 'react';
import { BUILDINGS } from '../../data/company/buildings.ts';
import {
  freePlots,
  landForSale,
  ownPlots,
  placeBuilding,
  type PlotOffer,
} from '../../game/company/land.ts';
import { areasOf } from '../../game/company/guide.ts';
import { chapterOf } from '../../game/company/rocket/hangar.ts';
import type { Building, BuildingKind } from '../../game/company/state.ts';
import { doIt, open, useAgency } from '../../state/agencyStore.ts';
import { useLand } from '../../state/landStore.ts';
import { agencyText, buildingText } from '../../text/agency.ts';
import { levelText } from '../../text/levels.ts';
import { MainButton } from '../MainButton.tsx';
import { million } from '../format.ts';
import { growthOf, winsOfLevel } from './growth.ts';
import { Headland } from './Headland.tsx';
import { LandDeal, OfferCard, PlotStrip } from './LandDeal.tsx';
import { LandingPlaces } from './LandingPlaces.tsx';
import { BuildingPicture, GrowthMark, Pips, Standing } from './Standing.tsx';
import { Heading, More, Onward, Sheet, Small, useCompany } from './parts.tsx';

const text = agencyText.build;
const KINDS = (Object.keys(BUILDINGS) as BuildingKind[]).filter(
  // The launch pad has a card of its own. The ground station has no use yet.
  (kind) => kind !== 'pad' && kind !== 'station',
);

export function BuildSheet({ visit }: { visit: (plot: number | null) => void }) {
  const company = useCompany();
  const plot = useAgency((s) => s.plot);
  const [bought, setBought] = useState<PlotOffer | null>(null);
  // Other screens lead here as well, and then the view goes along.
  useEffect(() => {
    const { place } = useLand.getState();
    if (plot !== null ? place !== plot : typeof place === 'number') visit(plot);
  }, [plot, visit]);
  const standing = company.buildings.find((one) => one.plot === plot);
  if (standing) return <Standing key={standing.id} building={standing} />;
  if (plot !== null && (bought?.plot === plot || !ownPlots(company).includes(plot)))
    return (
      <LandDeal
        key={plot}
        plot={plot}
        bought={bought}
        onBuy={setBought}
        onBuild={() => setBought(null)}
      />
    );
  return plot === null ? <Overview visit={visit} /> : <Empty plot={plot} />;
}

/** A free plot, and what could stand there. */
function Empty({ plot }: { plot: number }) {
  return (
    <Sheet back title={text.here}>
      <Choice place={(kind) => doIt(placeBuilding(kind, plot)) && open(null)} />
    </Sheet>
  );
}

/** All that the agency has built, and what could come next. */
function Overview({ visit }: { visit: (plot: number) => void }) {
  const company = useCompany();
  const free = freePlots(company);
  const [offer] = landForSale(company);
  const step = stepAmong(company, 'build', 'land', 'enlarge');
  const suggested = step.kind === 'build';
  // The one that helps most right now comes first.
  const best = step.kind === 'enlarge' ? step.id : null;
  const missing = KINDS.filter((kind) => !company.buildings.some((one) => one.kind === kind));
  const mine = company.buildings.length > 0 && (
    <section className="mt-6">
      <Heading>{levelText.yours}</Heading>
      <ul className="grid gap-2">
        {company.buildings
          .toSorted((x, y) => Number(y.id === best) - Number(x.id === best))
          .map((one) => (
            <li key={one.id}>
              <Mine building={one} best={one.id === best} />
            </li>
          ))}
      </ul>
    </section>
  );
  const place = (kind: BuildingKind) => {
    const taken = company.buildings.map((one) => one.plot);
    const [only, ...more] = ownPlots(company).filter((plot) => !taken.includes(plot));
    if (company.money < BUILDINGS[kind][1].cost) useAgency.setState({ why: 'not-enough-money' });
    else if (more.length > 0 || only === undefined) open(null, { placing: kind });
    else if (doIt(placeBuilding(kind, only))) {
      open(null);
      // A sheet that closes takes the view back to the whole land first.
      requestAnimationFrame(() => visit(only));
    }
  };
  return (
    <Sheet icon="build" title={agencyText.screens.build}>
      {areasOf(company).includes('store') && <Onward to="store" />}
      <Headland />
      <LandingPlaces />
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
          {offer && <OfferCard offer={offer} calls={best === null} />}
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
  const step = stepAmong(company, 'build', 'land', 'enlarge');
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
function Mine({ building, best }: { building: Building; best: boolean }) {
  const company = useCompany();
  const { kind, level, works } = building;
  const growth = works ? null : growthOf(company, building);
  const grows = growth?.locked === null ? growth : null;
  const [win] =
    grows && grows.level > 1 ? winsOfLevel(kind, grows.level as 2 | 3, chapterOf(company)) : [];
  return (
    <button
      type="button"
      className="card own-building"
      data-best={best || undefined}
      onClick={() => open('build', { plot: building.plot })}
    >
      <BuildingPicture kind={kind} level={level} />
      <span className="grid min-w-0 flex-1 gap-1">
        <span className="flex items-center gap-2.5 font-bold">
          {buildingText(kind).name}
          <Pips level={level} working={works !== null} />
          <span className="sr-only">{levelText.tag(level)}</span>
        </span>
        {!grows && (
          <span className="text-muted">
            {works ? levelText.opens(works.ready - company.day) : levelText.tag(level)}
          </span>
        )}
        {grows && (
          <span className="own-building-grow" data-ready={grows.ready || undefined}>
            {levelText.grow(win ?? levelText.enlarge, million(grows.cost))}
          </span>
        )}
      </span>
      {grows?.ready && <GrowthMark />}
    </button>
  );
}

import { FIRST_PLOTS, NEIGHBOURS, PLOT_ORDER } from '../../data/company/buildings.ts';
import { buyPlot, freePlots, landForSale, type PlotOffer } from '../../game/company/land.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { landText } from '../../text/land.ts';
import { dealText as text, neighbourText, plotText } from '../../text/land-deals.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { million } from '../format.ts';
import { play } from './effects.ts';
import { Face, type Mood } from './Face.tsx';
import { Icon } from './Icon.tsx';
import { Wish } from './Standing.tsx';
import { Sheet, useCompany } from './parts.tsx';

/** A plot that belongs to somebody else: who they are, what they want to see, and their price. */
export function LandDeal({
  plot,
  bought,
  onBuy,
  onBuild,
}: {
  plot: number;
  /** The deal that was just made. */
  bought: PlotOffer | null;
  onBuy: (offer: PlotOffer) => void;
  /** The new land is there to be built on. */
  onBuild: () => void;
}) {
  const company = useCompany();
  const [next] = landForSale(company);
  const key = NEIGHBOURS[PLOT_ORDER.indexOf(plot) - FIRST_PLOTS]?.key;
  if (!key) return null;
  if (bought?.plot === plot)
    return (
      <Sheet back title={text.yours}>
        <Person of={key} mood="happy" says={neighbourText(key).sold} />
        <div className="mt-5">
          <MainButton onClick={onBuild}>{text.build}</MainButton>
        </div>
        <Around />
        <p className="mt-2 text-muted">
          {next ? text.next(neighbourText(next.key).who) : text.last}
        </p>
      </Sheet>
    );
  if (next?.plot !== plot)
    return (
      <Sheet back title={text.later.title}>
        {next && (
          <div className="neighbour" data-shadow>
            <span className="neighbour-face">
              <Face portrait={key} />
            </span>
            <div className="self-center">
              <p className="mb-4">{text.later.text(neighbourText(next.key).who)}</p>
              <SideButton onClick={() => open('build', { plot: next.plot })}>
                {text.later.meet(neighbourText(next.key).who)}
              </SideButton>
            </div>
          </div>
        )}
        <Around />
      </Sheet>
    );
  const { needs, have, ready, price } = next;
  const short = price - company.money;
  const { waits, sells } = neighbourText(key);
  return (
    <Sheet back title={landText.neighbours[key as keyof typeof landText.neighbours]}>
      <Person of={key} says={ready ? sells : waits} />
      <Wants offer={next} />
      <p className="mt-4 flex items-center gap-2 text-lg font-bold">
        <Icon name="money" className="size-7 text-foil" />
        {text.asks(million(price))}
      </p>
      {ready && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <MainButton
            disabled={short > 0}
            onClick={() => {
              if (!doIt(buyPlot())) return;
              play('sign');
              onBuy(next);
            }}
          >
            {text.buy}
          </MainButton>
          {short > 0 && <p className="text-danger">{text.short(million(short))}</p>}
        </div>
      )}
      {!ready && needs.kind !== 'chapter' && (
        <p className="sr-only">{text.progress(have, needs.count)}</p>
      )}
      <Around />
    </Sheet>
  );
}

/** The wish of a neighbour, with a mark for each thing that they have seen already. */
function Wants({ offer: { needs, have } }: { offer: PlotOffer }) {
  const talks = needs.kind !== 'chapter';
  return (
    <div className="well mt-4 flex items-center justify-between gap-4">
      <p className="font-semibold">{text.wish(needs)}</p>
      {talks && (
        <span className="flex shrink-0 items-center gap-2 text-muted">
          <Wish have={have} count={needs.count} />
          {text.progress(have, needs.count)}
        </span>
      )}
    </div>
  );
}

function Person({ of, mood = 'calm', says }: { of: string; mood?: Mood; says: string }) {
  const { name } = neighbourText(of);
  return (
    <div className="neighbour" data-glad={mood === 'happy' || undefined}>
      <span className="neighbour-face">
        <Face portrait={of} mood={mood} />
      </span>
      <blockquote>
        <p className="text-sm font-semibold text-sky">{name}</p>
        <p className="text-lg leading-snug font-semibold">{says}</p>
      </blockquote>
    </div>
  );
}

/** Everybody around the field: who has sold, who is next, and shadows for the rest. */
function Around() {
  const company = useCompany();
  const sold = company.plots - FIRST_PLOTS;
  return (
    <ol className="around" aria-label={text.around}>
      {NEIGHBOURS.map(({ key }, at) => {
        const state = at < sold ? 'sold' : at === sold ? 'next' : 'later';
        return (
          <li
            key={key}
            data-state={state}
            aria-label={state === 'later' ? text.later.title : neighbourText(key).name}
            title={state === 'later' ? undefined : neighbourText(key).name}
          >
            <Face portrait={key} />
          </li>
        );
      })}
    </ol>
  );
}

/** The next neighbour in the list of buildings. `calls`: there is no other way to more room. */
export function OfferCard({ offer, calls = false }: { offer: PlotOffer; calls?: boolean }) {
  const { money } = useCompany();
  const { who } = neighbourText(offer.key);
  const go = () => open('build', { plot: offer.plot });
  const possible = offer.ready && money >= offer.price;
  return (
    <section className="card offer-card">
      <span className="offer-face">
        <Face portrait={offer.key} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="leading-tight font-bold">{offer.ready ? text.ready(who) : text.next(who)}</p>
        <p className="mt-0.5 mb-2.5 text-muted">
          {offer.ready ? text.asks(million(offer.price)) : text.wish(offer.needs)}
          {!offer.ready && offer.needs.kind !== 'chapter' && (
            <>, {text.progress(offer.have, offer.needs.count)}</>
          )}
        </p>
        {calls && possible ? (
          <MainButton onClick={go}>{text.see}</MainButton>
        ) : (
          <SideButton onClick={go}>{offer.ready ? text.see : text.later.meet(who)}</SideButton>
        )}
      </div>
    </section>
  );
}

/** All twelve plots in the order in which they come: built on, free, or still somebody else's. */
export function PlotStrip() {
  const company = useCompany();
  const free = freePlots(company);
  const used = company.plots - free;
  return (
    <div className="plot-strip">
      <div aria-hidden="true">
        {PLOT_ORDER.map((plot, at) => (
          <i key={plot} data-state={at < used ? 'used' : at < company.plots ? 'free' : undefined}>
            {at < used && <Icon name="build" className="size-5" />}
          </i>
        ))}
      </div>
      <p>
        <b>{plotText.used(used, company.plots)}</b>{' '}
        <span className={free > 0 ? 'text-sky' : 'text-muted'}>
          {free > 0 ? plotText.free(free) : plotText.full}
        </span>
      </p>
    </div>
  );
}

/** One quiet line while a neighbour would sell and the money is there. */
export function SaleNews() {
  const company = useCompany();
  const [offer] = landForSale(company);
  if (!offer?.ready || company.money < offer.price) return null;
  return (
    <button
      type="button"
      className="mt-3 block text-left text-sky underline"
      onClick={() => open('build', { plot: offer.plot })}
    >
      {text.ready(neighbourText(offer.key).who)}
    </button>
  );
}

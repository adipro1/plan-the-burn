import { BODIES } from '../../data/company/bodies.ts';
import { PARTS } from '../../data/company/parts.ts';
import { usable } from '../../game/company/design.ts';
import { playText } from '../../text/play.ts';
import { daysOf, priceOf, supplierOf, SUPPLIERS } from '../../game/company/shop.ts';
import type { Draft, Supplier } from '../../game/company/state.ts';
import { partText, supplierText } from '../../text/agency.ts';
import { adviceText } from '../../text/jobs.ts';
import { originText } from '../../text/crew.ts';
import { workshopExtra } from '../../text/screens.ts';
import { workshopText } from '../../text/workshop.ts';
import { kg, price, watts } from '../format.ts';
import { SideButton } from '../MainButton.tsx';
import { useCompany } from '../agency/parts.tsx';
import { Scrolls, Sign } from './pieces.tsx';
import { weightOf } from './Tray.tsx';

const text = workshopText.part;

/** The part that the player has clicked: what it is, who makes it, and how to take it off. */
export function PartPanel({
  draft,
  spot,
  altitude,
  pictures,
  onSupplier,
  onAll,
  onOff,
  onClose,
}: {
  draft: Draft;
  spot: string;
  /** km. How much of the Sun a panel sees depends on it. */
  altitude: number;
  pictures: ReadonlyMap<string, string>;
  onSupplier: (supplier: Supplier) => void;
  onAll: () => void;
  onOff: () => void;
  onClose: () => void;
}) {
  const company = useCompany();
  const key = spot === 'body' ? draft.body : draft.parts[spot];
  if (!key) return null;
  const { name, text: about } = partText(key);
  const part = PARTS[key];
  const body = BODIES[key];
  const now = supplierOf(draft.suppliers, spot);
  const stored = company.stock.some((item) => item.part === key && item.craft === null);
  const facts: [string, string][] = [[text.weight, kg(weightOf(key))]];
  if (part && part.uses > 0) facts.push([text.uses, watts(part.uses)]);
  if (body) facts.push([text.carries, kg(body.limit)]);
  const picture = pictures.get(key);
  return (
    <section key={key} className="ws-part land-sheet drawer" aria-label={name}>
      <header>
        {picture && <img src={picture} alt="" />}
        <h2 className="text-lg">{name}</h2>
        <button
          type="button"
          aria-label={workshopExtra.done}
          title={workshopExtra.done}
          onClick={onClose}
          className="round-button"
        >
          <Sign name="close" className="size-4" />
        </button>
      </header>
      <Scrolls>
        {stored ? (
          <p>{text.stored}</p>
        ) : (
          <fieldset className="ws-suppliers">
            <legend>{text.from}</legend>
            {(Object.keys(SUPPLIERS) as Supplier[]).map((supplier) => {
              const { faults } = SUPPLIERS[supplier];
              return (
                <label key={supplier} data-supplier={supplier}>
                  <input
                    type="radio"
                    name="supplier"
                    checked={now === supplier}
                    onChange={() => onSupplier(supplier)}
                  />
                  <span className="ws-maker">
                    <b>{supplierText(supplier).name}</b>
                    <small data-risk={faults > 1.1 ? 'high' : faults < 0.9 ? 'low' : undefined}>
                      {workshopText.risk(faults)}
                    </small>
                  </span>
                  <span>{workshopText.days(daysOf(supplier, company))}</span>
                  <b>{price(priceOf(key, supplier, company))}</b>
                </label>
              );
            })}
          </fieldset>
        )}
        {now === 'surplus' && !stored && <p className="mt-2">{originText(key)}</p>}
        <p className="mt-3 text-sm">
          {[
            ...facts.map(([fact, value]) => `${fact} ${value}`),
            ...(part?.makes ? [playText.makes(watts(usable(part, altitude).makes))] : []),
            ...(part?.stores
              ? [playText.stores(`${String(Math.round(usable(part, altitude).stores))} Wh`)]
              : []),
            ...(part ? [adviceText.room(part.room)] : []),
          ].join(', ')}
        </p>
        {part?.moves && <p className="mt-1 text-sm text-muted">{adviceText.moves}</p>}
        <p className="mt-1 text-sm text-muted">{about}</p>
      </Scrolls>
      <footer>
        {spot !== 'body' && <SideButton onClick={onOff}>{text.off}</SideButton>}
        {!stored && (
          <button type="button" onClick={onAll} className="ws-link">
            {text.all}
          </button>
        )}
      </footer>
    </section>
  );
}

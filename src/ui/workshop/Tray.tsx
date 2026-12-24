import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { LandStage } from '../../render/land/LandStage.ts';
import { priceOf, itemInfo } from '../../game/company/shop.ts';
import { PARTS } from '../../data/company/parts.ts';
import type { Supplier } from '../../game/company/state.ts';
import { partText, supplierText } from '../../text/agency.ts';
import { workshopExtra } from '../../text/screens.ts';
import { workshopText as text } from '../../text/workshop.ts';
import { useCompany } from '../agency/parts.tsx';
import { kg, million } from '../format.ts';
import { Sign } from './pieces.tsx';

export interface Choice {
  readonly spot: string;
  readonly key: string;
}

/** Weight with a full tank, because that is what the frame has to carry. */
export const weightOf = (key: string): number =>
  (itemInfo(key)?.mass ?? 0) + (PARTS[key]?.propellant ?? 0);

/** The parts that lie ready, as cards. A card can be dragged onto the satellite or clicked. */
export function Tray({
  stage,
  choices,
  fitted,
  makerOf,
  marked,
  locked = [],
  chosen,
  onGrab,
  onClick,
  dragged,
}: {
  stage: LandStage;
  choices: readonly Choice[];
  fitted: (choice: Choice) => boolean;
  /** Who the part in a spot comes from. */
  makerOf: (spot: string) => Supplier;
  /** Cards that solve the problem of the moment. */
  marked: readonly string[];
  /** Cards whose turn has not come yet. */
  locked?: readonly string[];
  chosen: string | null;
  onGrab: (spot: string, key: string, x: number, y: number) => void;
  onClick: (choice: Choice) => void;
  dragged: RefObject<boolean>;
}) {
  const list = useRef<HTMLUListElement>(null);
  const [ends, setEnds] = useState({ left: false, right: false });
  const look = useCallback(() => {
    const element = list.current;
    if (!element) return;
    const { scrollLeft, clientWidth, scrollWidth } = element;
    const left = scrollLeft > 4;
    const right = scrollLeft + clientWidth < scrollWidth - 4;
    setEnds((now) => (now.left === left && now.right === right ? now : { left, right }));
  }, []);
  const count = choices.length;
  useEffect(() => {
    const element = list.current;
    if (!element) return undefined;
    // A mouse wheel turns the tray, which has no other direction to go.
    const wheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      element.scrollLeft += event.deltaY;
      event.preventDefault();
    };
    element.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('resize', look);
    return () => {
      element.removeEventListener('wheel', wheel);
      window.removeEventListener('resize', look);
    };
  }, [look]);
  useEffect(look, [look, count]);
  const first = marked[0];
  useEffect(() => {
    // The card that helps is always in sight.
    list.current
      ?.querySelector(`[data-part="${first ?? ''}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [first]);
  /** Not all cards fit side by side, so both signs stay until they do. */
  const turns = ends.left || ends.right;
  const go = (side: 1 | -1) =>
    list.current?.scrollBy({ left: side * list.current.clientWidth * 0.7, behavior: 'smooth' });
  const hint = (choice: Choice | null) =>
    stage.workshop.hint(choice?.key ?? null, choice?.spot ?? null);
  const company = useCompany();
  return (
    <div className="ws-tray">
      {turns && (
        <button
          type="button"
          aria-label={text.scroll.left}
          disabled={!ends.left}
          onClick={() => go(-1)}
        >
          <Sign name="left" />
        </button>
      )}
      <ul
        ref={list}
        aria-label={text.parts}
        data-more={[ends.left && 'left', ends.right && 'right'].filter(Boolean).join(' ')}
        onScroll={look}
      >
        {choices.map((choice) => {
          const { spot, key } = choice;
          const { name } = partText(key);
          const on = fitted(choice);
          const maker = on ? makerOf(spot) : 'standard';
          const other = maker === 'standard' ? null : maker;
          const [weight, price] = [kg(weightOf(key)), million(priceOf(key, maker, company))];
          const picture = stage.workshop.pictures.get(key);
          return (
            <li key={key}>
              <button
                type="button"
                data-silent
                data-part={key}
                data-on={on ? '' : undefined}
                data-chosen={on && chosen === spot ? '' : undefined}
                data-marked={!on && marked.includes(key) ? '' : undefined}
                disabled={locked.includes(key)}
                aria-pressed={on}
                aria-label={`${text.card(name, weight, price)}${other ? `. ${workshopExtra.from(supplierText(other).name)}` : ''}`}
                className="ws-card"
                onPointerDown={(event) => {
                  if (event.button !== 0 || on) return;
                  onGrab(spot, key, event.clientX, event.clientY);
                }}
                onPointerEnter={() => !on && !locked.includes(key) && hint(choice)}
                onPointerLeave={() => hint(null)}
                onFocus={(event) => event.target.matches(':focus-visible') && !on && hint(choice)}
                onBlur={() => hint(null)}
                onClick={() => {
                  if (dragged.current) dragged.current = false;
                  else onClick(choice);
                }}
              >
                {picture && <img src={picture} alt="" draggable={false} />}
                <span className="ws-card-name">{name}</span>
                <span className="ws-card-facts">
                  {other ? (
                    <span className="ws-maker-mark" data-supplier={other}>
                      <Sign name={other} className="size-3.5" />
                      {supplierText(other).name}
                    </span>
                  ) : (
                    <span>{weight}</span>
                  )}
                  <span>{price}</span>
                </span>
                {on && (
                  <span className="ws-on">
                    <Sign name="tick" className="size-4" />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {turns && (
        <button
          type="button"
          aria-label={text.scroll.right}
          disabled={!ends.right}
          onClick={() => go(1)}
        >
          <Sign name="right" />
        </button>
      )}
    </div>
  );
}

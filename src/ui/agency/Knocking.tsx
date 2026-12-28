import { useMemo } from 'react';
import { knocking } from '../../game/company/rocket/seats.ts';
import type { Company } from '../../game/company/state.ts';
import { open } from '../../state/agencyStore.ts';
import { seatsText } from '../../text/seats.ts';
import { Face } from './Face.tsx';
import './knocking.css';

const text = seatsText.door;

/** Strangers in front of the hall, who want a seat on the rocket in there. */
export function Knocking({ company }: { company: Company }) {
  // It takes a few calculated flights to know whether anybody fits.
  const waiting = useMemo(() => knocking(company), [company]);
  const [first, ...others] = waiting;
  if (!first) return null;
  return (
    <button type="button" className="knocking" onClick={() => open('rocket')}>
      <span className="knocking-faces">
        {waiting.slice(0, 4).map(({ key }) => (
          <span key={key}>
            <Face portrait={key} mood="happy" />
          </span>
        ))}
      </span>
      <span>
        {text.wait(seatsText.strangers[first.key]?.name ?? '', others.length)}
        <b>{text.open}</b>
      </span>
    </button>
  );
}

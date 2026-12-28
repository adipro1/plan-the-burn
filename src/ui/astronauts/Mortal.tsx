import { isMortal, setMortal } from '../../game/company/astronauts/crew.ts';
import { doIt } from '../../state/agencyStore.ts';
import { astronautText } from '../../text/astronauts.ts';
import { useCompany } from '../agency/parts.tsx';

const { name, about } = astronautText.mortal;

/** Whether a flight can end badly for the people on it. */
export default function Mortal() {
  const on = isMortal(useCompany());
  return (
    <>
      <label className="mt-7 flex cursor-pointer items-center justify-between gap-4">
        <span className="font-medium">{name}</span>
        <input
          type="checkbox"
          checked={on}
          onChange={() => doIt(setMortal(!on))}
          className="size-5 accent-sky"
        />
      </label>
      <p className="mt-1 text-sm text-muted">{about}</p>
    </>
  );
}

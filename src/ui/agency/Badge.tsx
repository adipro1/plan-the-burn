import { LEADERS } from '../../data/company/leaders.ts';
import { agencyText, leaderName, traitText } from '../../text/agency.ts';
import { Face } from './Face.tsx';

/** Somebody who can lead a team. With `onChoose` the whole badge is a button. */
export function Badge({ person, onChoose }: { person: string; onChoose?: () => void }) {
  const info = LEADERS[person];
  if (!info) return null;
  const inside = (
    <>
      <Face portrait={info.portrait} />
      <span className="self-center">
        <span className="block text-lg font-medium">{leaderName(person)}</span>
        <span className="mt-1 block">{traitText(info.strength).text}</span>
        <span className="block text-muted">
          {agencyText.people.but(traitText(info.weakness).text)}
        </span>
      </span>
    </>
  );
  return onChoose ? (
    <button type="button" className="badge" onClick={onChoose}>
      {inside}
    </button>
  ) : (
    <div className="badge">{inside}</div>
  );
}

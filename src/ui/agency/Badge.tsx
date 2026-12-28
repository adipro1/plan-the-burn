import { LEADERS } from '../../data/company/leaders.ts';
import { leaderName } from '../../text/agency.ts';
import { hireText, natures, quotes, traitShort } from '../../text/crew.ts';
import { pay } from '../format.ts';
import { Face } from './Face.tsx';

/**
 * Somebody who could lead a team, as a person and not as a form. The whole badge is a button.
 * Without `onChoose` there is no desk for them yet, and nothing can be pressed.
 */
export function Badge({ person, onChoose }: { person: string; onChoose?: () => void }) {
  const info = LEADERS[person];
  if (!info) return null;
  const name = leaderName(person);
  const words = (
    <>
      <span className="badge-face" data-nature={info.nature}>
        <Face portrait={info.portrait} />
      </span>
      <span className="badge-words">
        <b className="title">{name}</b>
        <span className="text-sm text-muted">{natures[info.nature]}</span>
        <q>{quotes[person]}</q>
        <span className="badge-trait" data-good="">
          {traitShort[info.strength]}
        </span>
        <span className="badge-trait">{traitShort[info.weakness]}</span>
        <span className="text-sm text-muted">{hireText.pay(pay(info.salary))}</span>
      </span>
    </>
  );
  if (!onChoose)
    return (
      <div className="badge" data-waits>
        {words}
      </div>
    );
  return (
    <button type="button" className="badge" onClick={onChoose}>
      {words}
      <span className="badge-hire">{hireText.hire(name.split(' ')[0] ?? name)}</span>
    </button>
  );
}

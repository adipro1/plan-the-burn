import type { Check, Needs } from '../../game/company/design.ts';
import type { Quality } from '../../data/company/parts.ts';
import type { Contract } from '../../game/company/state.ts';
import { clientName, problemText } from '../../text/agency.ts';
import { adviceText as text, legText, wishText } from '../../text/jobs.ts';
import { against } from '../format.ts';
import { playText } from '../../text/play.ts';
import { Face } from '../agency/Face.tsx';
import { Gauge, Sign } from './pieces.tsx';

/** What the client said about this job, with everything that makes it different. */
export function wishesOf({
  mission,
  twists,
  client,
}: Pick<Contract, 'mission' | 'twists' | 'client'>): string[] {
  return [mission, ...(twists ?? [])].map((key) => wishText(key, client)).filter(Boolean);
}

/** The wish of the client, in their own words, and which of the three places this one is for. */
export function Wish({ contract, leg }: { contract: Contract; leg: string | undefined }) {
  const lines = wishesOf(contract);
  const place = leg === undefined ? undefined : legText[leg];
  if (lines.length === 0 && !place) return null;
  return (
    <div className="wish">
      {place && (
        <p>
          <b>{place.name}</b> {place.text}
        </p>
      )}
      {lines.map((line) => (
        <p key={line} className="wish-said" title={text.wish(clientName(contract.client))}>
          “{line}”
        </p>
      ))}
    </div>
  );
}

/** The limits that only this job has: bars for amounts, and ticks for the rest. */
export function WishGauges({ numbers, needs }: { numbers: Check; needs: Needs }) {
  const { room, bill, power, gives, problems } = numbers;
  const words = text.gauges;
  const empty = room === 0;
  const has = (problem: string) => problems.some((one) => one.problem === problem);
  const ticks: { key: string; name: string; good: boolean }[] = (
    Object.entries(needs.asks ?? {}) as [Quality, number][]
  ).map(([key, wanted]) => ({ key, name: words[key], good: gives[key] >= wanted }));
  if (needs.still)
    ticks.push({ key: 'still', name: words.still, good: !empty && !has('something-moves') });
  if (needs.fresh) ticks.push({ key: 'fresh', name: words.fresh, good: !has('second-hand') });
  return (
    <>
      {needs.room !== undefined && (
        <Gauge
          sign="weight"
          name={words.room}
          value={`${String(room)} / ${String(needs.room)}`}
          share={room / needs.room}
          state={room > needs.room ? 'bad' : 'good'}
        />
      )}
      {needs.watts !== undefined && (
        <Gauge
          sign="day"
          name={words.watts}
          value={`${against(power.uses, needs.watts).join(' / ')} W`}
          share={power.uses / needs.watts}
          state={power.uses > needs.watts ? 'bad' : 'good'}
        />
      )}
      {needs.budget !== undefined && (
        <Gauge
          sign="lock"
          name={words.budget}
          value={`${against(bill, needs.budget, 2).join(' / ')} M`}
          share={bill / needs.budget}
          state={bill > needs.budget ? 'bad' : 'good'}
        />
      )}
      {ticks.length > 0 && (
        <ul className="wish-ticks">
          {ticks.map(({ key, name, good }) => (
            <li key={key} data-good={good}>
              <Sign name={good ? 'tick' : 'close'} className="size-4" />
              {name}
              <span className="sr-only">{good ? text.yes : text.no}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Toni says what is wrong. What to do about it is only told to those who ask. */
export function Advice({
  problem,
  hint,
  more,
  first,
  onAsk,
}: {
  problem: string;
  /** The idea, once the player has asked for it. */
  hint: string | null;
  /** There is still something that he has not said. */
  more: boolean;
  /** This is the last satellite, and nothing has been changed yet. */
  first: boolean;
  onAsk: () => void;
}) {
  return (
    <div className="ws-says advice" aria-live="polite">
      <span className="ws-face">
        <Face portrait="toni" mood={hint === null ? 'worried' : 'happy'} />
      </span>
      <p>{hint ?? `${first ? `${text.startsFrom} ` : ''}${problemText(problem)}`}</p>
      {(hint === null || more) && (
        <button type="button" className="advice-ask" onClick={onAsk}>
          {hint === null ? text.ask : playText.which}
        </button>
      )}
    </div>
  );
}

import type { Effect } from '../../data/company/moments.ts';
import { teamName } from '../../text/agency.ts';
import { momentText } from '../../text/crew.ts';
import { million } from '../format.ts';

const text = momentText.effects;
const share = (value: number) => `${String(Math.abs(Math.round(value * 100)))}%`;

/** What a choice does, in a few words each, with the good ones in green. */
export function describe(effect: Effect): { good: boolean; words: string }[] {
  const { money, tired, days, works, faults, fame, research, learns, joins } = effect;
  const list: { good: boolean; words: string }[] = [];
  const add = (good: boolean, words: string) => list.push({ good, words });
  if (money) add(money > 0, `${money > 0 ? '+' : ''}${million(money)}`);
  if (days) add(days < 0, text.days(days));
  if (works) add(works < 0, text.works(works));
  if (faults) add(faults < 0, text.faults(share(faults), faults > 0));
  if (research) add(research > 0, text.research(share(research), research > 0));
  if (joins) add(true, text.joins(teamName(joins[0])));
  if (learns) add(true, text.learns(teamName(learns[0])));
  if (tired) {
    const [team, by] = tired;
    add(by < 0, text.tired(team === 'all' ? null : teamName(team), by > 0, Math.abs(by) >= 0.2));
  }
  if (fame) add(fame > 0, text.fame(share(fame), fame > 0));
  return list;
}

export function Effects({ effect }: { effect: Effect }) {
  const list = describe(effect);
  if (list.length === 0) return <span className="effect">{momentText.nothing}</span>;
  return list.map(({ good, words }) => (
    <span
      key={words}
      className="effect"
      data-good={good ? '' : undefined}
      data-bad={good ? undefined : ''}
    >
      {words}
    </span>
  ));
}

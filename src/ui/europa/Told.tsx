import { LEAST_ROUNDS, PAYS } from '../../data/company/europa.ts';
import type { WayAsk } from '../../game/company/europa/voyage.ts';
import { firstName } from '../../text/astronauts.ts';
import { wingWords } from '../../text/europa-way.ts';
import { europaRoomText } from '../../text/europa-room.ts';
import { Face } from '../agency/Face.tsx';
import { million } from '../format.ts';
import { MainButton } from '../MainButton.tsx';
import { Sheet } from '../mars/pieces.tsx';
import type { EuropaView } from './view.ts';

const text = europaRoomText.told;

/** What came of an answer: two sentences, and what it has cost. */
export function Told({
  view,
  told,
  cover,
  onClose,
}: {
  readonly view: EuropaView;
  readonly told: WayAsk;
  readonly cover: (pixels: number) => void;
  readonly onClose: () => void;
}) {
  const { rover, way, europa } = view;
  const answer = way?.answers[told];
  const walker = view.walker ? firstName(view.walker) : wingWords.somebody;
  const [title, about, pays] = ((): readonly [string, string, number?] => {
    const end = answer?.well ? 'well' : 'bad';
    switch (told) {
      case 'wing':
        return answer?.key === 'walk' ? [text.walk[0], text.walk[1](walker)] : text.shake[end];
      case 'mars':
        if (answer?.key === 'near') return [text.near[0], text.near[1](rover.name), PAYS.rover];
        return rover.sees
          ? [text.seen[0], text.seen[1](rover.name), PAYS.star]
          : [text.line[0], text.line[1](rover.name)];
      case 'earth':
        return [...(answer?.key === 'steer' ? text.steer : text.trust[end]), PAYS.town];
      case 'cold':
        return answer?.key === 'warm' ? text.warm : text.sleep;
      default:
        return [text.stutter[0], text.stutter[1](europa.design?.name ?? '')];
    }
  })();
  const good = told === 'stutter' || (answer?.well ?? true) || told === 'cold';
  // At Jupiter the braking and the coughing engine are told together.
  const brake = told === 'stutter' ? way?.answers.brake : undefined;
  const dives = (answer?.dives ?? 0) + (brake?.dives ?? 0);
  const hurt = (answer?.health ?? 0) + (brake?.health ?? 0);
  // Otherwise it would look as if the answer had been free.
  const byHand = dives > 0.25 && !!way && way.rounds < LEAST_ROUNDS + 0.001;
  return (
    <Sheet label={title} className="mars-answered" cover={cover}>
      <span className="mars-face">
        <Face portrait="toni" mood={good ? 'happy' : 'worried'} />
      </span>
      <div className="flex-1">
        <h1 className="text-xl">{title}</h1>
        <p className="text-muted">{about}</p>
        <p className="mars-facts mt-1">
          {/* How cold it was is only known at Jupiter. */}
          {!(told === 'cold' && answer?.key === 'sleep') && (
            <span data-good={dives < 0.25 || undefined} data-low={dives > 1 || undefined}>
              {text.cost(dives)}
            </span>
          )}
          {hurt > 0.005 && <span data-low>{text.hurt(hurt)}</span>}
          {pays !== undefined && <span data-good>{text.pays(million(pays))}</span>}
        </p>
        {byHand && <p className="mars-sign mt-1">{text.byHand(LEAST_ROUNDS)}</p>}
      </div>
      <MainButton onClick={onClose}>{europaRoomText.fine}</MainButton>
    </Sheet>
  );
}

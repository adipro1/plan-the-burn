import { useEffect } from 'react';
import type { MarsNews, Voyage } from '../../game/company/mars/state.ts';
import { marsRoomText } from '../../text/mars-room.ts';
import { Face } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import { million } from '../format.ts';
import { MainButton } from '../MainButton.tsx';
import { CraftPicture } from './draw/Craft.tsx';
import { Bar, Sheet } from './pieces.tsx';

const text = marsRoomText.arrive;

/** It is there. Nothing happens until the player wants to see it. */
export function Arrive({
  voyage,
  accent,
  cover,
  onWatch,
}: {
  readonly voyage: Voyage;
  readonly accent: string;
  readonly cover: (pixels: number) => void;
  readonly onWatch: () => void;
}) {
  const { kind, name, fuel, health } = voyage;
  const title = kind === 'asteroid' ? text.asteroidTitle(name) : text.title(name);
  return (
    <Sheet label={title} className="mars-arrive" role="alertdialog" cover={cover}>
      <CraftPicture kind={kind} accent={accent} />
      <div className="flex-1">
        <h1 className="text-2xl">{title}</h1>
        <p className="text-lg">{text.about[kind]}</p>
        <div className="mars-two">
          <Bar name={marsRoomText.craft.fuel} value={fuel} />
          <Bar name={marsRoomText.craft.health} value={health} />
        </div>
      </div>
      <MainButton large onClick={onWatch}>
        {text.watch[kind]}
      </MainButton>
    </Sheet>
  );
}

const good = (news: MarsNews): 'success' | 'partial' | 'lost' =>
  news.kind === 'orbit' ? 'success' : news.kind === 'lost-way' ? 'lost' : news.end.outcome;
const kindOf = (news: MarsNews) => (news.kind === 'orbit' ? 'orbiter' : news.of);

/** What came of an arrival. Bad news is told by somebody who has seen bad news before. */
export function Told({
  news,
  accent,
  twin,
  cover,
  onClose,
}: {
  readonly news: MarsNews;
  readonly accent: string;
  /** The rover in the yard could fly in its place. */
  readonly twin: boolean;
  readonly cover: (pixels: number) => void;
  readonly onClose: () => void;
}) {
  const outcome = good(news);
  useEffect(
    () => play(outcome === 'success' ? 'win' : outcome === 'partial' ? 'half' : 'loss'),
    [outcome],
  );
  const { told, again, pays, health, fine } = marsRoomText.told;
  const { title, text: words } = told(news);
  const rover = news.kind !== 'orbit' && (news.of === 'rover' || news.of === 'small-rover');
  return (
    <Sheet label={title} className="mars-arrive mars-told" role="alertdialog" cover={cover}>
      <span className="mars-told-picture" data-outcome={outcome}>
        {outcome === 'lost' ? (
          <Face portrait="toni" mood="worried" />
        ) : (
          <CraftPicture kind={kindOf(news)} accent={accent} />
        )}
      </span>
      <div className="flex-1">
        <h1 className="text-2xl">{title}</h1>
        <p className="text-lg">{words}</p>
        {news.kind === 'orbit' && (
          <div className="mars-two">
            <Bar name={health} value={news.health} />
          </div>
        )}
        {news.kind === 'touch' && news.pay > 0 && (
          <p className="mars-good">{pays(million(news.pay))}</p>
        )}
        {outcome === 'lost' && rover && twin && <p className="text-sky">{again}</p>}
      </div>
      <MainButton onClick={onClose}>{fine}</MainButton>
    </Sheet>
  );
}

/** What came of an answer to a craft on its way. */
export function Answered({
  words,
  outcome,
  cover,
  onClose,
}: {
  readonly words: string;
  readonly outcome: 'right' | 'wrong';
  readonly cover: (pixels: number) => void;
  readonly onClose: () => void;
}) {
  useEffect(() => play(outcome), [outcome]);
  return (
    <Sheet label={words} className="mars-answered" cover={cover}>
      <span className="mars-face">
        <Face portrait="toni" mood={outcome === 'right' ? 'happy' : 'worried'} />
      </span>
      <p className="flex-1 text-lg">{words}</p>
      <MainButton onClick={onClose}>{marsRoomText.answered.fine}</MainButton>
    </Sheet>
  );
}

import { useEffect } from 'react';
import { type NewsKind, flightText, newsText } from '../../text/flight.ts';
import { MainButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import { date } from '../format.ts';
import { Snapshot } from './Snapshot.tsx';

/** The front page on the morning after. */
export function Paper({
  kind,
  turn,
  name,
  mission,
  day,
  photo,
  onClose,
}: {
  kind: NewsKind;
  turn: number;
  name: string;
  mission: string;
  day: number;
  photo: HTMLCanvasElement | undefined;
  onClose: () => void;
}) {
  const text = flightText.paper;
  const [headline, line] = newsText(kind, Math.max(0, turn), name, mission);
  const others = [0, 1].map((i) => text.others[(day + i) % text.others.length] ?? ['', '']);
  useEffect(() => play('paper'), []);
  return (
    <dialog open aria-label={text.name} className="paper-table m-0 size-full max-h-none max-w-none">
      <article className="paper">
        <p className="paper-name">{text.name}</p>
        <p className="paper-line">
          <span>{text.motto}</span>
          <span>{date(day + 1)}</span>
          <span>{text.price}</span>
        </p>
        <h1>{headline}</h1>
        <div className="paper-columns">
          <div>
            {photo ? (
              <>
                <Snapshot from={photo} className="paper-photo" />
                <p className="paper-caption">{text.photo}</p>
              </>
            ) : (
              <p className="paper-none">{text.none}</p>
            )}
            <p className="paper-story">{line}</p>
          </div>
          <div className="paper-side">
            {others.map(([title, story]) => (
              <div key={title}>
                <h2>{title}</h2>
                <p>{story}</p>
              </div>
            ))}
            <div className="paper-filler" aria-hidden="true" />
          </div>
        </div>
      </article>
      <MainButton onClick={onClose}>{text.close}</MainButton>
    </dialog>
  );
}

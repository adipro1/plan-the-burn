import { useEffect, useRef, useState } from 'react';
import { BrakeScene } from '../../../render/europa/way/BrakeScene.ts';
import { wayKit } from '../../../render/europa/way/WayFilm.ts';
import { brakeWords as words } from '../../../text/europa-way.ts';
import { useCompany } from '../../agency/parts.tsx';
import { brakeSound } from '../../audio/europa-way.ts';
import { Ask } from '../../flight/Ask.tsx';
import { speaker } from '../../flight/film.ts';
import {
  Figure,
  Opening,
  Words,
  put,
  useBeat,
  useEveryFrame,
  useReel,
} from '../../mars/films/Frame.tsx';
import { useFilmSound } from '../../mars/films/sound.ts';
import type { BrakeProps } from './types.ts';
import { useWayFilm } from './wayParts.tsx';
import type { WayStage } from './wayStage.ts';
import { bentWing } from './wayStation.ts';

/** s to decide. */
const TIME = 15;

/** Into the first orbit round Jupiter. In the middle of it the engine coughs, and the film waits. */
export default function Brake({
  stage,
  design,
  near,
  question,
  answer,
  onAnswer,
  onDone,
}: BrakeProps & { stage: WayStage }) {
  const bent = bentWing(useCompany());
  // Somebody who comes back after the answer gets a film without a question.
  const [given] = useState(question ? null : (answer ?? { key: 'hold', well: true }));
  const sign = question?.sign === 'rough' ? 'rough' : 'even';
  const film = useWayFilm(
    stage,
    async (gl, space, livery) =>
      new BrakeScene(await wayKit(gl, space, livery, design), near, sign, given, bent),
    onDone,
  );
  return film ? <Show {...{ film, near, question, answer, onAnswer, onDone }} /> : <Opening />;
}

function Show({
  film,
  near,
  question,
  answer,
  onAnswer,
  onDone,
}: Omit<BrakeProps, 'design'> & { film: BrakeScene }) {
  const who = speaker(useCompany());
  const [asks, setAsks] = useState(false);
  const height = useRef<HTMLElement>(null);
  const done = useRef<HTMLElement>(null);
  const beat = useBeat(film.reel);
  const [heard] = useState(() => brakeSound(film));
  useReel(film.reel, {
    onAsk: () => {
      setAsks(true);
      film.cover(true);
    },
    onEnd: onDone,
  });
  useFilmSound(() => film.now.beat, heard);
  useEveryFrame(() => {
    put(height.current, words.awayValue(film.now.height));
    put(done.current, String(Math.round(film.now.done * 100)));
  });
  // The rules have decided: now the film may show it.
  const waits = asks && answer !== null;
  useEffect(() => {
    if (!waits || !answer) return;
    film.decide(answer);
    film.cover(false);
  }, [film, waits, answer]);

  const { captions, question: text } = words;
  const caption =
    beat === 'burns'
      ? captions.burns(near)
      : beat === 'catches'
        ? captions.catches(answer?.key ?? 'hold')
        : captions[beat]();
  return (
    <div className="meet">
      <section className="land-panel meet-bar mars-film-bar">
        <dl className="meet-numbers">
          <Figure name={words.away} value={height} unit={words.awayUnit} />
          <Figure name={words.done} value={done} unit="%" />
        </dl>
      </section>
      {asks && question && answer === null ? (
        <Ask
          says={text.says}
          sign={text.sign[question.sign ?? ''] ?? ''}
          crew={question.crew}
          time={TIME}
          mood="worried"
          who={who}
          timer={text.timer}
          ticks={3}
          onAnswer={onAnswer}
          answers={question.options.map((option) => {
            const [name = option.key, price = ''] = text.options[option.key] ?? [];
            return {
              key: option.key,
              name,
              price,
              below: <span className="moon-left">{text.costs(option)}</span>,
            };
          })}
        />
      ) : (
        <Words
          caption={
            beat === 'orbit' && answer ? (
              <>
                {caption} {words.paid(answer)}
              </>
            ) : (
              caption
            )
          }
          onSkip={() => film.skip()}
        />
      )}
    </div>
  );
}

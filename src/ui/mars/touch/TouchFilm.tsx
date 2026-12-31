import { useRef, useState } from 'react';
import { type TouchPlan, flyTouch } from '../../../game/company/mars/asteroid.ts';
import type { Voyage } from '../../../game/company/mars/state.ts';
import { TouchScene } from '../../../render/mars/asteroid/TouchScene.ts';
import { touchText as text } from '../../../text/mars-touch.ts';
import { useCompany } from '../../agency/parts.tsx';
import { shot } from '../../audio/engine.ts';
import { Ask, type Speaker } from '../../flight/Ask.tsx';
import { speaker } from '../../flight/film.ts';
import { landUnseen } from '../films/crew.ts';
import { Figure, Opening, Words, put, useBeat, useEveryFrame, useReel } from '../films/Frame.tsx';
import { type Heard, useFilmSound } from '../films/sound.ts';
import type { FilmStage } from '../films/stage.ts';
import { useFilm } from '../films/useFilm.ts';
import './touch.css';

/** Time to decide, s. High up there is no hurry. */
const CALM = 30;
const TIME = 15;

/** Nearly no sound at all: small engines through the hull, and one soft knock. */
const touchSound = ({ now }: TouchScene): Heard => {
  let before = now.since;
  return (sound, beat) => {
    sound.level('mars-engine', now.engine * 0.22, 0.25);
    if (beat === 'near') shot('radio', { gain: 0.25, after: 1 });
    if (before < 0 && now.since >= 0 && now.since < 1) shot('mars-stands', { gain: 0.3 });
    before = now.since;
    if (beat === 'cup') shot('control', { gain: 0.45, after: 1.4 });
    if (beat === 'home') shot('mars-lets-go', { gain: 0.25, after: 0.9 });
  };
};

/** The visit to an asteroid. One that was left goes on after its last answer. */
export default function TouchFilm({
  stage,
  voyage,
  onAnswer,
  onDone,
}: {
  stage: FilmStage;
  voyage: Voyage;
  onAnswer: (choice: string) => void;
  onDone: () => void;
}) {
  const who = speaker(useCompany());
  // What had been said when it began. Later answers go to the film by themselves.
  const [landing] = useState(voyage.landing?.by === 'touch' ? voyage.landing : null);
  const film = useFilm(
    stage,
    (gl, noise, livery) => {
      if (!landing) throw new Error('Nothing here touches an asteroid.');
      return TouchScene.make(gl, noise, livery);
    },
    () => landUnseen(voyage, onAnswer, onDone),
    (made) => landing && made.start(landing.plan, landing.choices),
  );
  if (!film || !landing) return <Opening />;
  return (
    <Touch {...{ film, who, onAnswer, onDone }} plan={landing.plan} before={landing.choices} />
  );
}

function Touch({
  film,
  plan,
  before,
  who,
  onAnswer,
  onDone,
}: {
  film: TouchScene;
  plan: TouchPlan;
  before: readonly string[];
  who: Speaker;
  onAnswer: (choice: string) => void;
  onDone: () => void;
}) {
  const [said, setSaid] = useState(before);
  const [asks, setAsks] = useState(false);
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const clock = useRef<HTMLElement>(null);
  const beat = useBeat(film.reel);
  const { next, end } = flyTouch(plan, said);
  useReel(film.reel, {
    onAsk: () => {
      setAsks(true);
      film.cover(true);
    },
    onEnd: onDone,
  });
  const [heard] = useState(() => touchSound(film));
  useFilmSound(() => film.now.beat, heard);
  useEveryFrame(() => {
    const { now, flight } = film;
    put(height.current, text.heightValue(now.height));
    put(speed.current, text.speedValue(now.speed));
    const { touches = Infinity, leaves = Infinity } = flight ?? {};
    const on = Math.min(now.since, leaves - touches);
    put(clock.current, on > 0 ? on.toFixed(0) : text.nothing);
  });

  const answer = (choice: string) => {
    if (!asks) return;
    setAsks(false);
    film.cover(false);
    // It is saved before anybody sees what comes of it.
    onAnswer(choice);
    const all = [...said, choice];
    setSaid(all);
    film.choose(all);
  };
  const call = asks ? next : null;
  const says = call ? text.call(call) : null;
  return (
    <div className="meet">
      <section className="land-panel meet-bar mars-film-bar">
        <dl className="meet-numbers">
          <Figure name={text.height} value={height} unit={text.heightUnit} />
          <Figure name={text.speed} value={speed} unit={text.speedUnit} />
          <Figure name={text.ground} value={clock} unit={text.groundUnit} />
        </dl>
      </section>
      {beat === 'cup' && end && (
        <output className="land-panel touch-catch">
          <span>{text.dust}</span>
          <b>{text.grams(end.grams)}</b>
        </output>
      )}
      {call && says ? (
        <Ask
          key={call.ask}
          says={says.says}
          sign={says.sign}
          crew={call.crew}
          time={call.ask === 'where' ? CALM : TIME}
          mood={call.sign === 'sinking' ? 'worried' : 'calm'}
          who={who}
          timer={text.timer}
          ticks={3}
          onAnswer={answer}
          answers={call.options.map(({ key, note }) => {
            const [name, price] = says.choice(key);
            return {
              key,
              name,
              price,
              below: <span className="moon-left">{says.note(note)}</span>,
            };
          })}
        />
      ) : (
        <Words caption={text.caption(beat, end?.story)} onSkip={() => film.skip()} />
      )}
    </div>
  );
}

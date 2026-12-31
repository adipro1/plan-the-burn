import { useRef, useState } from 'react';
import { type BouncePlan, flyBounce } from '../../../game/company/mars/bounce.ts';
import type { Voyage } from '../../../game/company/mars/state.ts';
import type { MarsSite } from '../../../game/company/rocket/mars.ts';
import { BounceScene } from '../../../render/mars/bounce/BounceScene.ts';
import { bounceText as words, filmText as text } from '../../../text/mars-films.ts';
import { useCompany } from '../../agency/parts.tsx';
import { Ask, type Speaker } from '../../flight/Ask.tsx';
import { speaker } from '../../flight/film.ts';
import { landUnseen } from './crew.ts';
import { Figure, Opening, Words, put, useBeat, useEveryFrame, useReel } from './Frame.tsx';
import { photosTaken } from './photos.ts';
import { SitePhoto } from './SitePhoto.tsx';
import { bounceSound, useFilmSound } from './sound.ts';
import type { FilmStage } from './stage.ts';
import { useFilm } from './useFilm.ts';

/** Time to decide, s. The place is chosen in the quiet before the arrival. */
const TIME = 15;
const CALM = 30;

/** The small landing on airbags. A landing that was left goes on after its last answer. */
export default function BounceFilm({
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
  const [landing] = useState(voyage.landing?.by === 'bounce' ? voyage.landing : null);
  const film = useFilm(
    stage,
    async (gl, noise, livery) => {
      if (!landing) throw new Error('Nothing here lands on bags.');
      const taken = landing.choices.length === 0 ? photosTaken() : null;
      const made = await BounceScene.make(gl, noise, livery, landing.plan.rover);
      await taken;
      return made;
    },
    () => landUnseen(voyage, onAnswer, onDone),
    (made) => landing && made.start(landing.plan, landing.choices),
  );
  if (!film || !landing) return <Opening />;
  return (
    <Bounce {...{ film, who, onAnswer, onDone }} plan={landing.plan} before={landing.choices} />
  );
}

function Bounce({
  film,
  plan,
  before,
  who,
  onAnswer,
  onDone,
}: {
  film: BounceScene;
  plan: BouncePlan;
  before: readonly string[];
  who: Speaker;
  onAnswer: (choice: string) => void;
  onDone: () => void;
}) {
  const [said, setSaid] = useState(before);
  const [asks, setAsks] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const height = useRef<HTMLElement>(null);
  const unit = useRef<HTMLSpanElement>(null);
  const speed = useRef<HTMLElement>(null);
  const count = useRef<HTMLElement>(null);
  const beat = useBeat(film.reel);
  const { next, end } = flyBounce(plan, said);
  useReel(film.reel, {
    onAsk: () => {
      setAsks(true);
      film.cover(true);
    },
    onEnd: onDone,
  });
  const [heard] = useState(() => bounceSound(film));
  useFilmSound(() => film.now.beat, heard);
  useEveryFrame(() => {
    const { now } = film;
    const [value, of] = words.heightValue(now.height);
    put(height.current, value);
    put(unit.current, of);
    put(speed.current, words.speedValue(now.speed));
    put(count.current, String(now.hits));
    if (bar.current) bar.current.dataset['joined'] = String(now.beat === 'rises');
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
  const says = call ? words.call(call) : null;
  return (
    <div className="meet">
      <section ref={bar} className="land-panel meet-bar mars-film-bar">
        <dl className="meet-numbers">
          <Figure name={text.height} value={height} unit={unit} />
          <Figure name={text.speed} value={speed} unit={words.speedUnit} />
          <Figure name={words.count} value={count} unit="" />
        </dl>
      </section>
      {call && says ? (
        <Ask
          key={call.ask}
          says={says.says}
          sign={says.sign}
          crew={call.crew}
          time={call.ask === 'site' ? CALM : TIME}
          mood="calm"
          who={who}
          timer={words.timer}
          ticks={3}
          onAnswer={answer}
          answers={call.options.map(({ key, note }) => {
            const [name, price] = says.choice(key);
            return {
              key,
              name,
              price,
              above: call.ask === 'site' && <SitePhoto site={key as MarsSite} />,
              below: <span className="moon-left">{says.note(note)}</span>,
            };
          })}
        />
      ) : (
        <Words caption={words.caption(beat, end?.story)} onSkip={() => film.skip()} />
      )}
    </div>
  );
}

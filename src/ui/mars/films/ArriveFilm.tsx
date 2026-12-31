import { useRef } from 'react';
import type { Voyage } from '../../../game/company/mars/state.ts';
import { ArriveScene } from '../../../render/mars/voyage/ArriveScene.ts';
import { capturePass } from '../../../render/mars/voyage/pass.ts';
import { arriveText as words, filmText as text } from '../../../text/mars-films.ts';
import { Figure, Opening, Words, put, useBeat, useEveryFrame, useReel } from './Frame.tsx';
import { arriveSound, useFilmSound } from './sound.ts';
import type { FilmStage } from './stage.ts';
import { useFilm } from './useFilm.ts';

/** The orbiter brakes behind Mars, and its first picture comes home line by line. */
export default function ArriveFilm({
  stage,
  voyage,
  onDone,
}: {
  stage: FilmStage;
  voyage: Voyage;
  onDone: () => void;
}) {
  const film = useFilm(
    stage,
    (gl, noise, livery) => ArriveScene.make(gl, noise, livery, capturePass(voyage.plan)),
    onDone,
  );
  return film ? <Arrive film={film} voyage={voyage} onDone={onDone} /> : <Opening />;
}

function Arrive({
  film,
  voyage: { name, fuel, health },
  onDone,
}: {
  film: ArriveScene;
  voyage: Voyage;
  onDone: () => void;
}) {
  const bar = useRef<HTMLElement>(null);
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const beat = useBeat(film.reel);
  useReel(film.reel, { onEnd: onDone });
  useFilmSound(() => film.now.beat, arriveSound(film));
  useEveryFrame(() => {
    const { now } = film;
    put(height.current, now.hidden ? words.nothing : text.km(now.height));
    put(speed.current, now.hidden ? words.nothing : text.kms(now.speed));
    if (bar.current) bar.current.dataset['joined'] = String(now.beat === 'picture');
  });
  return (
    <div className="meet">
      <section ref={bar} className="land-panel meet-bar mars-film-bar">
        <dl className="meet-numbers">
          <Figure name={text.speed} value={speed} unit={text.kmsUnit} />
          <Figure name={text.height} value={height} unit={text.kmUnit} />
        </dl>
        <div className="meet-gauges">
          <Gauge name={words.fuel} full={fuel} />
          <Gauge name={words.health} full={health} />
        </div>
      </section>
      {beat === 'picture' && (
        <figure className="moon-photo mars-first-photo">
          <div aria-hidden="true">
            <i />
          </div>
          <figcaption>{words.photo}</figcaption>
        </figure>
      )}
      <Words caption={words.captions[beat](name)} onSkip={() => film.skip()} />
    </div>
  );
}

function Gauge({ name, full }: { name: string; full: number }) {
  return (
    <>
      <span>{name}</span>
      <i
        ref={(one) => one?.style.setProperty('--full', Math.max(0.03, full).toFixed(3))}
        data-low={full < 0.25}
      />
    </>
  );
}

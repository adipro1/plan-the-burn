import { type RefObject, useRef } from 'react';
import { BRAKES } from '../../../data/company/mars.ts';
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
  const tank = useRef<HTMLElement>(null);
  const beat = useBeat(film.reel);
  useReel(film.reel, { onEnd: onDone });
  useFilmSound(() => film.now.beat, arriveSound(film));
  useEveryFrame(() => {
    const { now } = film;
    put(height.current, now.hidden ? words.nothing : text.km(now.height));
    put(speed.current, now.hidden ? words.nothing : text.kms(now.speed));
    // It brakes with what is left in the tank, and the rules count half a tank for it.
    if (!now.hidden) fill(tank.current, fuel - Math.min(fuel, BRAKES) * now.burnt);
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
          <Gauge name={words.fuel} bar={tank} />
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

function fill(one: HTMLElement | null, full: number): void {
  one?.style.setProperty('--full', Math.max(0.03, full).toFixed(3));
}

/** With `bar` somebody else fills it, in every picture. */
function Gauge({
  name,
  full = 1,
  bar,
}: {
  name: string;
  full?: number;
  bar?: RefObject<HTMLElement | null>;
}) {
  return (
    <>
      <span>{name}</span>
      <i ref={bar ?? ((one) => fill(one, full))} data-low={full < 0.25} />
    </>
  );
}

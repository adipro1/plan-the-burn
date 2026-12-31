import { useRef } from 'react';
import type { Voyage } from '../../../game/company/mars/state.ts';
import { swingPass } from '../../../render/mars/voyage/pass.ts';
import { SwingScene } from '../../../render/mars/voyage/SwingScene.ts';
import { filmText as text, swingText } from '../../../text/mars-films.ts';
import { Figure, Opening, Words, put, useBeat, useEveryFrame, useReel } from './Frame.tsx';
import { swingSound, useFilmSound } from './sound.ts';
import type { FilmStage } from './stage.ts';
import { useFilm } from './useFilm.ts';

/** The craft swings past the Earth, as high as the player has said and as well as it has aimed. */
export default function SwingFilm({
  stage,
  voyage,
  choice,
  onDone,
}: {
  stage: FilmStage;
  voyage: Voyage;
  choice: string;
  onDone: () => void;
}) {
  const film = useFilm(
    stage,
    (gl, noise, livery) =>
      SwingScene.make(gl, noise, livery, voyage.kind, swingPass(voyage.plan, choice)),
    onDone,
  );
  return film ? <Swing film={film} onDone={onDone} /> : <Opening />;
}

function Swing({ film, onDone }: { film: SwingScene; onDone: () => void }) {
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const beat = useBeat(film.reel);
  useReel(film.reel, { onEnd: onDone });
  useFilmSound(() => film.now.beat, swingSound(film));
  useEveryFrame(() => {
    put(height.current, text.km(film.now.height));
    put(speed.current, text.kms(film.now.speed));
  });
  const { captions, hot } = swingText;
  const { pass } = film;
  const caption = {
    comes: captions.comes,
    past: () => (film.hot ? hot : captions.past(pass.height)),
    bends: captions.bends,
    away: () => captions.away(pass.gives),
  }[beat]();
  return (
    <div className="meet">
      <section className="land-panel meet-bar mars-film-bar">
        <dl className="meet-numbers">
          <Figure name={text.speed} value={speed} unit={text.kmsUnit} />
          <Figure name={text.height} value={height} unit={text.kmUnit} />
        </dl>
      </section>
      <Words caption={caption} onSkip={() => film.skip()} />
    </div>
  );
}

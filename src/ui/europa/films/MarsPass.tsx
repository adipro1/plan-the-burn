import { useRef, useState } from 'react';
import type { RoverDesign } from '../../../game/company/mars/rover.ts';
import { MarsPassScene, onBoard } from '../../../render/europa/way/MarsPassScene.ts';
import { wayKit } from '../../../render/europa/way/WayFilm.ts';
import { marsPassWords as words } from '../../../text/europa-way.ts';
import { filmText } from '../../../text/mars-films.ts';
import { useCompany } from '../../agency/parts.tsx';
import { marsPassSound } from '../../audio/europa-way.ts';
import { Figure, Opening, put, useBeat, useEveryFrame } from '../../mars/films/Frame.tsx';
import type { MarsPassProps } from './types.ts';
import { Captions, useWayFilm } from './wayParts.tsx';
import type { WayStage } from './wayStage.ts';
import { bentWing } from './wayStation.ts';

/** Past Mars, over the rover that still stands there. */
export default function MarsPass({
  stage,
  design,
  near,
  roverSees,
  rover,
  onDone,
}: MarsPassProps & { stage: WayStage }) {
  const company = useCompany();
  const built: RoverDesign = {
    size: 'large',
    wheels: 'soft',
    power: 'sun',
    tools: [],
    ...(company.mars?.drive?.plan.design ?? company.mars?.rover),
    name: rover,
  };
  const film = useWayFilm(
    stage,
    async (gl, space, livery) =>
      MarsPassScene.make(
        await wayKit(gl, space, livery, design),
        near,
        roverSees,
        built,
        bentWing(company),
      ),
    onDone,
  );
  return film ? <Show film={film} rover={rover} near={near} onDone={onDone} /> : <Opening />;
}

function Show({
  film,
  rover,
  near,
  onDone,
}: Pick<MarsPassProps, 'rover' | 'near' | 'onDone'> & { film: MarsPassScene }) {
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const beat = useBeat(film.reel);
  const [heard] = useState(() => marsPassSound(film));
  useEveryFrame(() => {
    put(height.current, filmText.km(film.now.height));
    put(speed.current, filmText.kms(film.now.speed));
  });
  return (
    <div className="meet">
      <section
        className="land-panel meet-bar mars-film-bar"
        // On the ground nobody knows how fast the star is.
        style={onBoard(beat) ? undefined : { visibility: 'hidden' }}
      >
        <dl className="meet-numbers">
          <Figure name={filmText.speed} value={speed} unit={filmText.kmsUnit} />
          <Figure name={filmText.height} value={height} unit={filmText.kmUnit} />
        </dl>
      </section>
      {beat === 'photo' && (
        <figure className="moon-photo">
          <figcaption>{words.photo(rover, filmText.km(film.pass.height))}</figcaption>
        </figure>
      )}
      <Captions
        film={film}
        words={(one) =>
          one === 'past'
            ? words.captions.past(near)
            : one === 'sleeps' || one === 'dusk'
              ? words.captions[one](rover)
              : words.captions[one]()
        }
        heard={heard}
        onDone={onDone}
      />
    </div>
  );
}

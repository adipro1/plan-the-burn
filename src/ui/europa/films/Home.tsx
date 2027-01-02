import { useRef, useState } from 'react';
import { HomeScene, overHome } from '../../../render/europa/way/HomeScene.ts';
import { wayKit } from '../../../render/europa/way/WayFilm.ts';
import { homeWords as words } from '../../../text/europa-way.ts';
import { filmText } from '../../../text/mars-films.ts';
import { useCompany } from '../../agency/parts.tsx';
import { homeSound } from '../../audio/europa-way.ts';
import { Figure, Opening, put, useBeat, useEveryFrame } from '../../mars/films/Frame.tsx';
import type { HomeProps } from './types.ts';
import { Captions, useWayFilm } from './wayParts.tsx';
import type { WayStage } from './wayStage.ts';
import { bentWing } from './wayStation.ts';

/** Past the Earth at night. The town of the player answers with its lights, or sleeps. */
export default function Home({
  stage,
  design,
  lights,
  well,
  agency,
  buildings,
  onDone,
}: HomeProps & { stage: WayStage }) {
  const bent = bentWing(useCompany());
  const film = useWayFilm(
    stage,
    async (gl, space, livery) =>
      HomeScene.make(await wayKit(gl, space, livery, design), { lights, well, buildings, bent }),
    onDone,
  );
  return film ? (
    <Show {...{ film, lights, well, agency, onDone }} name={design.name} />
  ) : (
    <Opening />
  );
}

function Show({
  film,
  name,
  lights,
  well,
  agency,
  onDone,
}: Pick<HomeProps, 'lights' | 'well' | 'agency' | 'onDone'> & { film: HomeScene; name: string }) {
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const beat = useBeat(film.reel);
  const [heard] = useState(() => homeSound(film));
  const { captions } = words;
  useEveryFrame(() => {
    put(height.current, filmText.km(film.now.height));
    put(speed.current, filmText.kms(film.now.speed));
  });
  return (
    <div className="meet">
      <section
        className="land-panel meet-bar mars-film-bar"
        style={overHome(beat, well) ? undefined : { visibility: 'hidden' }}
      >
        <dl className="meet-numbers">
          <Figure name={filmText.speed} value={speed} unit={filmText.kmsUnit} />
          <Figure name={filmText.height} value={height} unit={filmText.kmUnit} />
        </dl>
      </section>
      <Captions
        film={film}
        words={(one) =>
          one === 'coast'
            ? captions.coast(agency, lights)
            : one === 'lights'
              ? captions.lights(lights)
              : one === 'saw'
                ? captions.saw(name, lights)
                : one === 'on'
                  ? captions.on(well)
                  : captions[one]()
        }
        heard={heard}
        onDone={onDone}
      />
    </div>
  );
}

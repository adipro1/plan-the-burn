import { useRef, useState } from 'react';
import { LeaveScene } from '../../../render/europa/way/LeaveScene.ts';
import { stationKit } from '../../../render/europa/way/StationFilm.ts';
import { leaveWords as words } from '../../../text/europa-way.ts';
import { filmText } from '../../../text/mars-films.ts';
import { useCompany } from '../../agency/parts.tsx';
import { leaveSound } from '../../audio/europa-way.ts';
import { Figure, Opening, put, useEveryFrame } from '../../mars/films/Frame.tsx';
import type { LeaveProps } from './types.ts';
import { Captions, useWayFilm } from './wayParts.tsx';
import type { WayStage } from './wayStage.ts';
import { bentWing, modulesOf } from './wayStation.ts';

/** The ship leaves the Earth, and its large tank stays behind. */
export default function Leave({ stage, design, onDone }: LeaveProps & { stage: WayStage }) {
  const company = useCompany();
  const modules = modulesOf(company);
  const bent = bentWing(company);
  const film = useWayFilm(
    stage,
    async (gl, space, livery) =>
      LeaveScene.make(await stationKit(modules, gl, space, livery, design), bent),
    onDone,
  );
  return film ? <Show film={film} name={design.name} onDone={onDone} /> : <Opening />;
}

function Show({ film, name, onDone }: { film: LeaveScene; name: string; onDone: () => void }) {
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const [heard] = useState(() => leaveSound(film));
  useEveryFrame(() => {
    put(height.current, filmText.km(film.now.height));
    put(speed.current, filmText.kms(film.now.speed));
  });
  return (
    <div className="meet">
      <section className="land-panel meet-bar mars-film-bar">
        <dl className="meet-numbers">
          <Figure name={filmText.speed} value={speed} unit={filmText.kmsUnit} />
          <Figure name={filmText.height} value={height} unit={filmText.kmUnit} />
        </dl>
      </section>
      <Captions
        film={film}
        words={(beat) => words.captions[beat](name)}
        heard={heard}
        onDone={onDone}
      />
    </div>
  );
}

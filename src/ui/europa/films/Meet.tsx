import { useRef, useState } from 'react';
import { MeetScene } from '../../../render/europa/way/MeetScene.ts';
import { stationKit } from '../../../render/europa/way/StationFilm.ts';
import { meetWords as words } from '../../../text/europa-way.ts';
import { useCompany } from '../../agency/parts.tsx';
import { meetSound } from '../../audio/europa-way.ts';
import { Figure, Opening, put, useEveryFrame } from '../../mars/films/Frame.tsx';
import type { MeetProps } from './types.ts';
import { Captions, useWayFilm } from './wayParts.tsx';
import type { WayStage } from './wayStage.ts';
import { modulesOf } from './wayStation.ts';

/** The ship meets its tank beside the own station, and one of its wings jams. */
export default function Meet({ stage, design, onDone }: MeetProps & { stage: WayStage }) {
  const modules = modulesOf(useCompany());
  const film = useWayFilm(
    stage,
    async (gl, space, livery) =>
      new MeetScene(await stationKit(modules, gl, space, livery, design)),
    onDone,
  );
  return film ? <Show film={film} name={design.name} onDone={onDone} /> : <Opening />;
}

function Show({ film, name, onDone }: { film: MeetScene; name: string; onDone: () => void }) {
  const bar = useRef<HTMLElement>(null);
  const gap = useRef<HTMLElement>(null);
  const [heard] = useState(() => meetSound(film));
  useEveryFrame(() => {
    const { now } = film;
    put(gap.current, words.gapValue(now.gap));
    if (bar.current) bar.current.dataset['joined'] = String(now.gap <= 0);
  });
  return (
    <div className="meet">
      <section ref={bar} className="land-panel meet-bar mars-film-bar">
        <dl className="meet-numbers">
          <Figure name={words.gap} value={gap} unit={words.gapUnit} />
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

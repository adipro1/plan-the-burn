import { useState } from 'react';
import { WingScene } from '../../../render/europa/way/WingScene.ts';
import { stationKit } from '../../../render/europa/way/StationFilm.ts';
import { wingWords } from '../../../text/europa-way.ts';
import { useCompany } from '../../agency/parts.tsx';
import { wingSound } from '../../audio/europa-way.ts';
import { Opening } from '../../mars/films/Frame.tsx';
import type { WingProps } from './types.ts';
import { Captions, useWayFilm } from './wayParts.tsx';
import type { WayStage } from './wayStage.ts';
import { modulesOf, nameOfWalker } from './wayStation.ts';

/** The wing that jams: somebody pulls it free, or the engines shake it. */
export default function Wing({
  stage,
  design,
  answer,
  well,
  walker,
  onDone,
}: WingProps & { stage: WayStage }) {
  const modules = modulesOf(useCompany());
  const film = useWayFilm(
    stage,
    async (gl, space, livery) =>
      new WingScene(await stationKit(modules, gl, space, livery, design), answer, well),
    onDone,
  );
  return film ? <Show {...{ film, well, walker, onDone }} /> : <Opening />;
}

function Show({
  film,
  well,
  walker,
  onDone,
}: Pick<WingProps, 'well' | 'walker' | 'onDone'> & { film: WingScene }) {
  const [heard] = useState(() => wingSound(film));
  const { captions } = wingWords;
  return (
    <div className="meet">
      <Captions
        film={film}
        words={(beat) =>
          beat === 'out'
            ? captions.out(nameOfWalker(walker))
            : beat === 'opens' || beat === 'whole'
              ? captions[beat](well)
              : captions[beat]()
        }
        heard={heard}
        onDone={onDone}
      />
    </div>
  );
}

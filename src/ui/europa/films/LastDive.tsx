import { useEffect, useRef, useState } from 'react';
import { LastScene } from '../../../render/europa/ice/LastScene.ts';
import { BOTTOM } from '../../../render/europa/ice/RadarPicture.ts';
import { wayKit } from '../../../render/europa/way/WayFilm.ts';
import { diveText, lastText as text } from '../../../text/europa-ice.ts';
import { deepTone, lastSound } from '../../audio/europa-ice.ts';
import {
  Figure,
  Opening,
  Words,
  put,
  useBeat,
  useEveryFrame,
  useReel,
} from '../../mars/films/Frame.tsx';
import { useFilmSound } from '../../mars/films/sound.ts';
import './ice.css';
import type { LastDiveProps } from './types.ts';
import { useWayFilm } from './wayParts.tsx';
import type { WayStage } from './wayStage.ts';

/** The last and lowest dive. The radar draws the ice line by line, until there is water. */
export function LastDive({
  stage,
  design,
  last,
  health,
  onDone,
}: LastDiveProps & { stage: WayStage }) {
  const film = useWayFilm(
    stage,
    async (gl, space, livery) => new LastScene(await wayKit(gl, space, livery, design), last),
    onDone,
  );
  return film ? <Show film={film} last={last} health={health} onDone={onDone} /> : <Opening />;
}
export default LastDive;

/** How loud the tone is in each view, and how bright. */
const TONE: Readonly<Partial<Record<string, readonly [gain: number, open: number]>>> = {
  surface: [0.35, 0.15],
  ice: [0.6, 0.25],
  again: [0.5, 0.15],
  bottom: [0.9, 0.55],
  water: [0.55, 0.08],
  // Silence, for the only second that matters.
  spot: [0.04, 0],
  on: [0.5, 0.35],
  end: [0.35, 0.2],
};

function Show({
  film,
  last,
  health,
  onDone,
}: Pick<LastDiveProps, 'last' | 'health' | 'onDone'> & { film: LastScene }) {
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const depth = useRef<HTMLElement>(null);
  const beat = useBeat(film.reel);
  useReel(film.reel, { onEnd: onDone });
  const [heard] = useState(() => lastSound(film));
  useFilmSound(() => film.now.beat, heard);
  const tone = useRef<ReturnType<typeof deepTone> | null>(null);
  useEffect(() => {
    const made = (tone.current = deepTone());
    return () => made.stop();
  }, []);
  useEffect(() => {
    const [gain, open] = TONE[beat] ?? [0, 0];
    tone.current?.level(gain, open);
  }, [beat]);
  useEveryFrame(() => {
    const { now } = film;
    put(height.current, text.depthValue(now.height));
    put(speed.current, diveText.kms(now.speed));
    put(depth.current, text.depthValue(Math.min(1, now.front) * last.ice));
  });
  const flies = beat === 'falls' || beat === 'lowest';
  const ended =
    beat === 'bottom' || beat === 'water' || beat === 'spot' || beat === 'on' || beat === 'end';
  const caption = {
    falls: text.falls,
    lowest: text.lowest,
    turns: '',
    surface: health < 0.35 ? text.tired : text.surface,
    ice: text.ice,
    dark: text.broke,
    again: text.again,
    bottom: text.bottom,
    water: text.water,
    spot: text.spot,
    on: text.on,
    end: text.end,
  }[beat];
  return (
    <div className="meet ice-film">
      {flies && (
        <section className="land-panel meet-bar mars-film-bar">
          <dl className="meet-numbers">
            <Figure name={diveText.height} value={height} unit={diveText.kmUnit} />
            <Figure name={diveText.speed} value={speed} unit={diveText.kmsUnit} />
            <div>
              <dt>{diveText.health}</dt>
              <dd>
                <b>{diveText.percent(health)}</b>
              </dd>
            </div>
          </dl>
        </section>
      )}
      {!flies && beat !== 'turns' && (
        <section className="land-panel ice-deep" data-gone={ended || beat === 'dark'}>
          <span>{text.depth}</span>
          <b>
            <span ref={depth} />
            <small>{text.depthUnit}</small>
          </b>
        </section>
      )}
      {ended && (
        <p className="ice-bottom" style={{ top: `${String(BOTTOM * 100)}%` }}>
          {text.ends(last.ice)}
        </p>
      )}
      <Words caption={flies ? caption : ''} onSkip={() => film.skip()} />
      {!flies && caption !== '' && (
        <output key={beat} className="ice-quiet">
          {caption}
        </output>
      )}
    </div>
  );
}

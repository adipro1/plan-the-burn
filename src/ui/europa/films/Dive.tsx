import { useEffect, useRef, useState } from 'react';
import { PLACES, TROUBLE_EFFECTS } from '../../../game/company/europa/tour.ts';
import { DiveScene, FALLS as DIVE_SKIMS } from '../../../render/europa/ice/DiveScene.ts';
import { wayKit } from '../../../render/europa/way/WayFilm.ts';
import { diveText as text } from '../../../text/europa-ice.ts';
import { europaRoomText } from '../../../text/europa-room.ts';
import { answerSound, diveSound, troubleSound } from '../../audio/europa-ice.ts';
import { useCompany } from '../../agency/parts.tsx';
import { speaker } from '../../flight/film.ts';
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
import { Memory, Strip, TroubleAsk } from './iceParts.tsx';
import { RadarStrip } from './iceRadar.ts';
import type { DiveProps } from './types.ts';
import { useWayFilm } from './wayParts.tsx';
import type { WayStage } from './wayStage.ts';

/** One dive past Europa: down to the ice, along it, and away again with what was found. */
export function Dive(props: DiveProps & { stage: WayStage }) {
  const { stage, design, place, low, question, dive, onAnswer, onDone } = props;
  const film = useWayFilm(
    stage,
    async (gl, space, livery) => {
      const made = new DiveScene(await wayKit(gl, space, livery, design), place, low);
      made.tell(dive, question !== null);
      return made;
    },
    // Without its picture the crew answers, and the story goes on.
    () => (question ? onAnswer(question.crew) : onDone()),
  );
  return film ? <Show {...props} film={film} /> : <Opening />;
}
export default Dive;

/** How much of the finds an answer has left over, for the picture of the radar. */
const qualityOf = ({ dive }: Pick<DiveProps, 'dive'>): number => {
  if (!dive?.trouble) return 1;
  const all = TROUBLE_EFFECTS[dive.trouble];
  const effect = dive.answer === 'safe' ? all.safe : dive.well ? all.fine : all.bad;
  return Math.min(1, effect.finds ?? 1);
};

function Show({
  film,
  design,
  number,
  place,
  low,
  health,
  risk,
  question,
  dive,
  onAnswer,
  onDone,
}: DiveProps & { film: DiveScene }) {
  const who = speaker(useCompany());
  const { kind } = PLACES[place];
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const screen = useRef<HTMLCanvasElement>(null);
  const strip = useRef<RadarStrip | null>(null);
  const [asks, setAsks] = useState(false);
  /** The sign of the trouble, for as long as its answer is not seen yet. */
  const [trouble, setTrouble] = useState(question);
  if (question && question !== trouble) setTrouble(question);
  const beat = useBeat(film.reel);
  useReel(film.reel, {
    onAsk: () => {
      setAsks(true);
      troubleSound();
    },
    onEnd: onDone,
  });
  const [heard] = useState(() => diveSound(film, risk));
  useFilmSound(() => film.now.beat, heard);
  useEffect(() => {
    if (screen.current) strip.current = new RadarStrip(screen.current, kind);
  }, [kind]);
  const quality = qualityOf({ dive });
  useEveryFrame(() => {
    const { now, reel } = film;
    put(height.current, text.km(now.height));
    put(speed.current, text.kms(now.speed));
    const drawing = strip.current;
    if (!drawing || now.beat === 'falls') return;
    const waiting = asks && now.beat !== 'lowest';
    const after = now.beat === 'lowest' || now.beat === 'leaves';
    drawing.run(
      (reel.seconds - DIVE_SKIMS) * 34 + now.waits * 9,
      after ? quality : 1,
      // Radiation leaves white dots, more of them the weaker the electronics are.
      (0.0002 + 0.005 * (1 - health) ** 2) * (0.3 + now.close),
    );
    if (trouble && (waiting || now.beat === 'answers'))
      drawing.sign(trouble.trouble, trouble.seems === 'bad', now.waits);
  });

  const answer = (key: 'brave' | 'safe') => {
    if (!asks || !question) return;
    setAsks(false);
    // It is saved before anybody sees what comes of it.
    onAnswer(key);
  };
  useEffect(() => {
    if (!dive) return;
    film.tell(dive, false);
    if (dive.trouble) answerSound(dive.well);
  }, [film, dive]);

  const words = europaRoomText.places[place];
  const caption = {
    falls: () => text.falls(number, words, low),
    skims: () => text.skims[kind],
    answers: () => {
      const after = dive?.trouble ? text.troubles[dive.trouble].after : null;
      return after ? after[dive?.answer === 'safe' ? 'safe' : dive?.well ? 'well' : 'bad'] : '';
    },
    lowest: () => text.lowest[low ? 'low' : 'high'],
    leaves: () => text.leaves,
    saves: () => '',
  }[beat]();
  return (
    <div className="meet ice-film">
      <section className="land-panel meet-bar mars-film-bar ice-bar">
        <dl className="meet-numbers">
          <Figure name={text.height} value={height} unit={text.kmUnit} />
          <Figure name={text.speed} value={speed} unit={text.kmsUnit} />
          <div>
            <dt>{text.health}</dt>
            <dd>
              <b>{text.percent(health)}</b>
            </dd>
          </div>
          <div className="ice-risk">
            <dt>{text.risk}</dt>
            <dd>
              <b data-high={risk > 0.15}>{text.percent(risk)}</b>
            </dd>
          </div>
        </dl>
      </section>
      <Strip
        design={design}
        place={place}
        low={low}
        screen={screen}
        gone={beat === 'falls' || beat === 'saves'}
      />
      {asks && question ? (
        <TroubleAsk question={question} who={who} onAnswer={answer} />
      ) : (
        <Words caption={caption} onSkip={() => film.skip()} />
      )}
      {beat === 'saves' && dive && <Memory dive={dive} />}
    </div>
  );
}

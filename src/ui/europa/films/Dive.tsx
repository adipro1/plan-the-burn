import { useEffect, useMemo, useRef, useState } from 'react';
import { tourOf } from '../../../game/company/europa/agency.ts';
import { type Dive as Flown, PLACES, TROUBLE_EFFECTS } from '../../../game/company/europa/tour.ts';
import { DiveScene } from '../../../render/europa/ice/DiveScene.ts';
import { wayKit } from '../../../render/europa/way/WayFilm.ts';
import { diveText as text } from '../../../text/europa-ice.ts';
import { europaRoomText } from '../../../text/europa-room.ts';
import { answerSound, diveSound, signSound, troubleSound } from '../../audio/europa-ice.ts';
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
import { Memory, Strip, TroubleAsk, aboardAfter, keptOf, savesFor, tooHot } from './iceParts.tsx';
import { RadarStrip } from './iceRadar.ts';
import type { DiveProps } from './types.ts';
import { useWayFilm } from './wayParts.tsx';
import type { WayStage } from './wayStage.ts';

type Shown = DiveProps & {
  stage: WayStage;
  /** All dives so far, from the saved game if they are not given. The lab page has no game. */
  dives?: readonly Flown[];
};

/** One dive past Europa: down to the ice, along it, and away again with what was found. */
export function Dive(props: Shown) {
  const { stage, design, number, place, low, question, dive, onAnswer, onDone } = props;
  const film = useWayFilm(
    stage,
    async (gl, space, livery) => {
      const made = new DiveScene(await wayKit(gl, space, livery, design), place, low, number);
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
  dives,
}: Shown & { film: DiveScene }) {
  const company = useCompany();
  const who = speaker(company);
  const all = useMemo(() => dives ?? tourOf(company)?.dives ?? [], [dives, company]);
  // What is on board now, and what came of it once this dive is among them.
  const kept = useMemo(() => {
    const before = all.slice(0, number - 1);
    return dive
      ? keptOf([...before, dive])
      : { old: aboardAfter(before), melted: 0, failed: false };
  }, [all, dive, number]);
  const { kind } = PLACES[place];
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const screen = useRef<HTMLCanvasElement>(null);
  const strip = useRef<RadarStrip | null>(null);
  const [asks, setAsks] = useState(false);
  /** The sign of the trouble, for as long as its answer is not seen yet. */
  const [trouble, setTrouble] = useState(question);
  if (question && question !== trouble) setTrouble(question);
  const told = useRef(false);
  const beat = useBeat(film.reel);
  const asked = useRef(false);
  const ask = () => {
    if (asked.current) return;
    asked.current = true;
    setAsks(true);
    troubleSound();
  };
  useReel(film.reel, { onAsk: ask, onEnd: onDone });
  const [heard] = useState(() => diveSound(film, risk));
  useFilmSound(() => film.now.beat, heard);
  useEffect(() => {
    if (screen.current) strip.current = new RadarStrip(screen.current, kind);
  }, [kind]);
  const quality = qualityOf({ dive });
  const [hear] = useState(signSound);
  useEveryFrame(() => {
    const { now, reel } = film;
    // The film says it only once, and on a slow computer perhaps before anybody listens.
    if (reel.seconds >= reel.asks) ask();
    put(height.current, text.km(now.height));
    put(speed.current, text.kms(now.speed));
    if (asks && trouble) hear(trouble.seems === 'bad', now.waits);
    const drawing = strip.current;
    if (!drawing || now.beat === 'falls') return;
    const waiting = asks && now.beat !== 'lowest';
    const after = now.beat === 'lowest' || now.beat === 'leaves';
    drawing.run(
      (reel.seconds - film.draws) * 34 + now.waits * 9,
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
    // The saved game may be written again meanwhile. The film hears of its dive only once.
    if (!dive || told.current) return;
    told.current = true;
    film.tell(dive, false, savesFor(dive, kept));
    if (dive.trouble) answerSound(dive.well);
  }, [film, dive, kept]);

  const words = europaRoomText.places[place];
  const caption = {
    falls: () => text.falls(number, words, low),
    skims: () => text.skims[kind],
    answers: () => {
      if (dive && tooHot(dive) && kept.old === 0) return text.sparedAfter;
      const after = dive?.trouble ? text.troubles[dive.trouble].after : null;
      return after ? after[dive?.answer === 'safe' ? 'safe' : dive?.well ? 'well' : 'bad'] : '';
    },
    // Who has flown often knows these words.
    lowest: () => (number > 2 && !low ? '' : text.lowest[low ? 'low' : 'high']),
    leaves: () => (number > 2 ? '' : text.leaves),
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
        sign={asks && question ? text.troubles[question.trouble].signs[question.seems] : null}
      />
      {asks && question ? (
        <TroubleAsk
          question={question}
          who={who}
          old={kept.old}
          first={!all.slice(0, number - 1).some((one) => one.trouble)}
          onAnswer={answer}
        />
      ) : (
        <Words caption={caption} onSkip={() => film.skip()} />
      )}
      {beat === 'saves' && dive && <Memory dive={dive} kept={kept} />}
    </div>
  );
}

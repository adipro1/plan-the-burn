import { useEffect, useRef, useState } from 'react';
import { GoodbyeScene } from '../../../render/europa/ice/GoodbyeScene.ts';
import { wayKit } from '../../../render/europa/way/WayFilm.ts';
import { goodbyeText as text } from '../../../text/europa-ice.ts';
import { goodbyeSound, pulseSound } from '../../audio/europa-ice.ts';
import { Opening, Words, put, useBeat, useEveryFrame, useReel } from '../../mars/films/Frame.tsx';
import { useFilmSound } from '../../mars/films/sound.ts';
import './ice.css';
import { IceMina } from './iceMina.tsx';
import type { GoodbyeProps } from './types.ts';
import { useWayFilm } from './wayParts.tsx';
import type { WayStage } from './wayStage.ts';

/** The last words, the last button, a small light far away, and then nothing. */
export function Goodbye({
  stage,
  design,
  words,
  hand,
  age,
  onDone,
}: GoodbyeProps & { stage: WayStage }) {
  const film = useWayFilm(
    stage,
    async (gl, space, livery) =>
      new GoodbyeScene(await wayKit(gl, space, livery, design), hand, text.button),
    onDone,
  );
  return film ? <Show {...{ film, design, words, hand, age, onDone }} /> : <Opening />;
}
export default Goodbye;

/** Seconds from one signal to the next. */
const BEATS = 1.9;
const [WIDE, HIGH] = [260, 44];

/** One soft beat on a line that goes by, for as long as the ship is heard. */
function drawPulse(page: CanvasRenderingContext2D, clock: number, endsAt: number): void {
  page.clearRect(0, 0, WIDE, HIGH);
  page.lineWidth = 2.5;
  page.lineJoin = 'round';
  page.strokeStyle = '#5cc0ff';
  page.beginPath();
  for (let x = 0; x <= WIDE; x += 2) {
    const at = clock - ((WIDE - x) / WIDE) * 5.2;
    const since = ((at % BEATS) + BEATS) % BEATS;
    const heard = at > 0 && at - since < endsAt ? 1 : 0;
    const up = heard * Math.exp(-(((since - 0.22) / 0.075) ** 2)) * 15;
    const low = heard * Math.exp(-(((since - 0.4) / 0.07) ** 2)) * 6;
    page.lineTo(x, HIGH / 2 + 3 - up + low);
  }
  page.stroke();
}

function Show({
  film,
  design,
  words,
  hand,
  age,
  onDone,
}: Omit<GoodbyeProps, 'words'> & { words: GoodbyeProps['words']; film: GoodbyeScene }) {
  const pulse = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLElement>(null);
  const press = useRef<HTMLButtonElement>(null);
  const ends = useRef(Infinity);
  const beats = useRef(0);
  const [asks, setAsks] = useState(false);
  const beat = useBeat(film.reel);
  const asked = useRef(false);
  const ask = () => {
    if (asked.current) return;
    asked.current = true;
    setAsks(true);
  };
  useReel(film.reel, { onAsk: ask, onEnd: onDone });
  const [heard] = useState(() => goodbyeSound(film));
  useFilmSound(() => film.now.beat, heard);
  useEffect(() => {
    if (asks) press.current?.focus();
  }, [asks]);
  useEveryFrame(() => {
    const { clock } = film.reel;
    // The film says it only once, and on a slow computer perhaps before anybody listens.
    if (film.reel.seconds >= film.reel.asks) ask();
    const { signal } = film.now;
    if (signal > 0) ends.current = Infinity;
    else if (ends.current === Infinity) ends.current = clock;
    const page = pulse.current?.getContext('2d');
    if (page) drawPulse(page, clock, ends.current);
    put(label.current, signal > 0 ? text.signal : text.stopped);
    const count = Math.floor((clock - 0.2) / BEATS);
    if (count > beats.current && signal > 0) pulseSound(1);
    beats.current = count;
  });
  const caption = {
    sent: text.sent[words],
    hears: text.hears(design.name),
    grows: text.why,
    mina: text.hand.mina(age),
    button: hand === 'mina' || asks ? '' : text.hand.me,
    falls: text.falls,
    flash: text.flash,
    stops: text.stops,
    silence: text.silence(design.name),
  }[beat];
  const quiet = beat === 'stops' || beat === 'silence' || beat === 'sent';
  return (
    <div className="meet ice-film">
      {beat === 'mina' && <IceMina />}
      <section className="land-panel ice-pulse">
        <canvas ref={pulse} width={WIDE} height={HIGH} aria-hidden="true" />
        <b ref={label} className="text-sm" />
      </section>
      {asks && (
        <div className="ice-press">
          <button
            ref={press}
            type="button"
            data-silent
            aria-label={text.press}
            onClick={() => {
              setAsks(false);
              film.press();
            }}
          />
          <p>
            {text.press}
            <small>{text.pressAbout}</small>
          </p>
        </div>
      )}
      <Words
        caption={quiet ? '' : caption}
        onSkip={() => (setAsks(false), film.press(), film.skip())}
      />
      {quiet && (
        <output key={beat} className="ice-quiet">
          {caption}
        </output>
      )}
    </div>
  );
}

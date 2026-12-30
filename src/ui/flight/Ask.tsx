import { type ReactNode, useEffect, useEffectEvent, useRef } from 'react';
import { Face } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import './meet.css';
import './moon.css';

export interface Speaker {
  readonly portrait: string;
  readonly name: string;
  readonly short: string;
}
export interface Answer {
  readonly key: string;
  readonly name: string;
  readonly price: string;
  /** Above the name, and below the price. */
  readonly above?: ReactNode;
  readonly below?: ReactNode;
}

const SETTLES = 0.4;

/** A question during a landing. Without an answer in time, the crew decides. */
export function Ask({
  says,
  sign,
  answers,
  crew,
  time,
  mood,
  who,
  timer,
  ticks = 5,
  onAnswer,
}: {
  says: string;
  sign: string;
  answers: readonly Answer[];
  crew: string;
  /** Seconds to decide. */
  time: number;
  mood: 'calm' | 'worried';
  who: Speaker;
  /** What the clock is called for people who cannot see it. */
  timer: string;
  /** The last seconds are heard. */
  ticks?: number;
  onAnswer: (choice: string) => void;
}) {
  const ring = useRef<SVGCircleElement>(null);
  const seconds = useRef<HTMLSpanElement>(null);
  const choose = (at: number) => {
    const answer = answers[at];
    if (answer) onAnswer(answer.key);
  };
  const send = useEffectEvent(onAnswer);
  const typed = useEffectEvent(choose);
  useEffect(() => {
    let left = time;
    let last = performance.now();
    let whole = time;
    let settles = SETTLES;
    let frame = 0;
    const tick = (at: number) => {
      // Nobody loses time while the page is in the background.
      const passed = document.hidden ? 0 : Math.min(0.5, (at - last) / 1000);
      if (settles > 0) settles -= passed;
      else left -= passed;
      last = at;
      const share = Math.max(0, left / time);
      if (ring.current) {
        ring.current.style.strokeDashoffset = String(1 - share);
        ring.current.dataset['late'] = String(left < 3);
      }
      const shown = Math.max(0, Math.ceil(left));
      if (seconds.current) seconds.current.textContent = String(shown);
      if (shown < whole) {
        whole = shown;
        if (shown <= ticks) play('tick');
      }
      if (left <= 0) return send(crew);
      frame = requestAnimationFrame(tick);
      return undefined;
    };
    frame = requestAnimationFrame(tick);
    const press = (event: KeyboardEvent) => typed(Number(event.key) - 1);
    window.addEventListener('keydown', press);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', press);
    };
  }, [crew, time, ticks]);

  return (
    <section className="trouble land-sheet meet-call" role="alertdialog" aria-label={says}>
      <header className="trouble-head">
        <span className="trouble-face">
          <Face portrait={who.portrait} mood={mood} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-sky">{who.name}</p>
          <h1 className="text-2xl">{says}</h1>
          {sign && <p className="moon-sign">{sign}</p>}
        </div>
        <div className="trouble-clock" role="timer" aria-label={timer}>
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="27" />
            <circle ref={ring} cx="32" cy="32" r="27" pathLength={1} />
          </svg>
          <span ref={seconds}>{time}</span>
        </div>
      </header>
      <div className="trouble-choices" data-many={answers.length}>
        {answers.map(({ key, name, price, above, below }, i) => (
          <button
            key={key}
            type="button"
            className="trouble-choice"
            onClick={() => choose(i)}
            data-silent
          >
            {above}
            <span className="title text-lg">{name}</span>
            <span className="trouble-price">{price}</span>
            {below}
          </button>
        ))}
      </div>
    </section>
  );
}

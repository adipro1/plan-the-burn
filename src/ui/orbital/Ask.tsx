import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { orbitalText as text } from '../../text/orbital.ts';
import { MainButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';

export interface AskOption {
  readonly key: string;
  readonly name: string;
  readonly price: string;
  /** Something small under the words, such as a chance. */
  readonly more?: ReactNode;
}

/** How far something under the picture is covered, so that the picture moves up. */
export function useCover(cover: (pixels: number) => void) {
  const card = useRef<HTMLElement>(null);
  const tell = useEffectEvent(cover);
  useEffect(() => {
    const one = card.current;
    if (!one) return undefined;
    const measure = () => tell(innerHeight - one.getBoundingClientRect().top);
    const watch = new ResizeObserver(measure);
    watch.observe(one);
    measure();
    return () => {
      watch.disconnect();
      tell(0);
    };
  }, []);
  return card;
}

/** Somebody asks something. With `time` a clock runs, and without an answer they do as they think. */
export function Ask({
  face,
  name,
  says,
  options,
  time,
  onAnswer,
  cover,
  crew,
}: {
  face: ReactNode;
  name: string;
  says: string;
  options: readonly AskOption[];
  /** Seconds to decide. */
  time?: number;
  crew?: string;
  onAnswer: (key: string) => void;
  cover: (pixels: number) => void;
}) {
  const card = useCover(cover);
  const ring = useRef<SVGCircleElement>(null);
  const seconds = useRef<HTMLSpanElement>(null);
  const send = useEffectEvent(onAnswer);
  const press = useEffectEvent((event: KeyboardEvent) => {
    const option = options[Number(event.key) - 1];
    if (option && !event.repeat) onAnswer(option.key);
  });
  useEffect(() => {
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);
  useEffect(() => {
    if (time === undefined || crew === undefined) return undefined;
    let left = time + 0.4;
    let last = performance.now();
    let whole = time;
    let frame = 0;
    const tick = (at: number) => {
      // Nobody loses time while the page is in the background.
      left -= document.hidden ? 0 : Math.min(0.5, (at - last) / 1000);
      last = at;
      if (ring.current) {
        ring.current.style.strokeDashoffset = String(1 - Math.min(1, Math.max(0, left / time)));
        ring.current.dataset['late'] = String(left < 3);
      }
      const shown = Math.min(time, Math.max(0, Math.ceil(left)));
      if (seconds.current) seconds.current.textContent = String(shown);
      if (shown < whole) {
        whole = shown;
        if (shown < 6) play('tick');
      }
      if (left <= 0) return send(crew);
      frame = requestAnimationFrame(tick);
      return undefined;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [time, crew]);
  return (
    <section
      ref={card}
      className="trouble land-sheet orbital-ask"
      role="alertdialog"
      aria-label={says}
    >
      <header className="trouble-head">
        <span className="trouble-face">{face}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-sky">{name}</p>
          <h1 className="text-2xl">{says}</h1>
        </div>
        {time !== undefined && (
          <div className="trouble-clock" role="timer" aria-label={text.walk.silence}>
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="27" />
              <circle ref={ring} cx="32" cy="32" r="27" pathLength={1} />
            </svg>
            <span ref={seconds}>{time}</span>
          </div>
        )}
      </header>
      <div className="trouble-choices" data-many={options.length}>
        {options.map(({ key, name: called, price, more }) => (
          <button
            key={key}
            type="button"
            className="trouble-choice"
            onClick={() => onAnswer(key)}
            data-silent
          >
            <span className="title text-lg">{called}</span>
            <span className="trouble-price">{price}</span>
            {more}
          </button>
        ))}
      </div>
    </section>
  );
}

/** The chance as people say it, with a bar. */
export function Odds({ chance, words }: { chance: number; words: string }) {
  return (
    <span className="trouble-odds">
      <span className="trouble-gauge" aria-hidden="true">
        <span style={{ width: `${String(chance * 100)}%` }} data-low={chance < 0.5} />
      </span>
      {words}
    </span>
  );
}

/** What would be left of air and battery at the hatch. */
export function Left({ rows }: { rows: readonly (readonly [string, number, number])[] }) {
  const [had] = useState(rows.map(([, , before]) => before));
  return (
    <span className="meet-left">
      {rows.map(([name, left], i) => (
        <span key={name}>
          {name}
          <i
            style={{ '--full': Math.max(0, left), '--had': had[i] ?? 1 } as CSSProperties}
            data-less
            data-low={left < 0.12 || undefined}
          />
        </span>
      ))}
    </span>
  );
}

/** What came of something, in one sentence. */
export function Said({
  face,
  good,
  children,
  cover,
  onClose,
}: {
  face: ReactNode;
  good: boolean;
  children: ReactNode;
  cover: (pixels: number) => void;
  onClose: () => void;
}) {
  const card = useCover(cover);
  const [told] = useState(good);
  useEffect(() => play(told ? 'right' : 'wrong'), [told]);
  return (
    <section ref={card} className="orbital-card land-sheet" data-good={good || undefined}>
      <span className="orbital-card-face">{face}</span>
      <p className="flex-1 text-lg">{children}</p>
      <MainButton onClick={onClose}>{text.fine}</MainButton>
    </section>
  );
}

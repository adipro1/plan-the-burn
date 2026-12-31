import { type ReactNode, type RefObject, useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Reel } from '../../../render/mars/voyage/Reel.ts';
import { filmText as text } from '../../../text/mars-films.ts';
import { useEscape } from '../../flight/useEscape.ts';
import { SideButton } from '../../MainButton.tsx';
import '../../flight/meet.css';
import '../../flight/moon.css';
import './films.css';

/** Goes on for every picture of the page, without React. */
export function useEveryFrame(run: () => void): void {
  const now = useEffectEvent(run);
  useEffect(() => {
    let frame = requestAnimationFrame(function tick() {
      frame = requestAnimationFrame(tick);
      now();
    });
    return () => cancelAnimationFrame(frame);
  }, []);
}

/** The view that a film shows now. Changes only with the view. */
export function useBeat<Key extends string>(reel: Reel<Key>, changed?: (key: Key) => void): Key {
  const [beat, setBeat] = useState<Key>(() => reel.now().shot.key);
  const last = useRef<Key | null>(null);
  useEveryFrame(() => {
    const { key } = reel.now().shot;
    if (key === last.current) return;
    last.current = key;
    setBeat(key);
    changed?.(key);
  });
  return beat;
}

/** Listens for the question and the end of a film. */
export function useReel<Key extends string>(
  reel: Reel<Key>,
  { onAsk, onEnd }: { onAsk?: () => void; onEnd: () => void },
): void {
  const ask = useEffectEvent(() => onAsk?.());
  const end = useEffectEvent(onEnd);
  useEffect(() => {
    reel.listen(
      () => ask(),
      () => end(),
    );
    return () => reel.listen();
  }, [reel]);
}

export const put = (one: HTMLElement | null, words: string): void => {
  if (one && one.textContent !== words) one.textContent = words;
};

export function Opening() {
  return (
    <div className="meet-opening">
      <output className="title">{text.opening}</output>
    </div>
  );
}

/** One number of the bar at the top. The film writes it. */
export function Figure({
  name,
  value,
  unit,
}: {
  name: string;
  value: RefObject<HTMLElement | null>;
  unit: string | RefObject<HTMLSpanElement | null>;
}) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>
        <b ref={value} />
        {typeof unit === 'string' ? unit : <span ref={unit} />}
      </dd>
    </div>
  );
}

/** One line at the lower edge, and the way out of the film. */
export function Words({ caption, onSkip }: { caption: ReactNode; onSkip: () => void }) {
  useEscape(onSkip);
  return (
    <>
      {caption !== '' && caption !== null && (
        <output
          key={String(caption)}
          className="own-caption land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
        >
          {caption}
        </output>
      )}
      <div className="absolute right-4 bottom-4">
        <SideButton onClick={onSkip}>{text.skip}</SideButton>
      </div>
    </>
  );
}

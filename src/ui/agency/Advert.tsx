import { useEffect, useRef, useState } from 'react';
import { SKIPS } from '../../data/company/skips.ts';
import { playAdvert } from '../../state/adverts.ts';
import { endAdvert, useAgency } from '../../state/agencyStore.ts';
import { advertText as text, skipText } from '../../text/skips.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { skippable } from './SkipButton.tsx';
import { useCompany } from './parts.tsx';
import { play } from './effects.ts';
import { BakeryPoster } from './BakeryPoster.tsx';

/** Shown when the last skip is used up and the player asks for more. */
export function Advert() {
  return useAgency((s) => s.advert) ? <AdvertDialog /> : null;
}

const ROUND = 2 * Math.PI * 21;

function AdvertDialog() {
  const days = skippable(useCompany());
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState<number>(SKIPS.adSeconds);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    if (!element || !frame.current) return undefined;
    const before = document.activeElement;
    // The browser keeps the keyboard inside.
    element.showModal();
    // Not the button that closes it: whoever pressed Enter twice wanted the skips.
    element.focus();
    const stop = new AbortController();
    playAdvert({ frame: frame.current, onLeft: setLeft, signal: stop.signal }).then(
      (watched) => {
        if (stop.signal.aborted) return;
        if (!watched) return endAdvert(false);
        play('right');
        setDone(true);
      },
      () => {
        if (!stop.signal.aborted) endAdvert(false);
      },
    );
    return () => {
      stop.abort();
      element.close();
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);
  // The button that had the keyboard is gone, so the next one gets it.
  useEffect(() => {
    if (done) dialog.current?.querySelector('button')?.focus();
  }, [done]);
  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className="advert land-sheet"
      aria-labelledby="advert-title"
      aria-describedby="advert-about"
      onCancel={(event) => {
        event.preventDefault();
        // Whoever has watched it gets the skips, whichever way the dialog closes.
        endAdvert(done);
      }}
    >
      <header>
        <h1 id="advert-title">{text.title}</h1>
        <p id="advert-about">{text.about}</p>
      </header>
      <div className="advert-frame" ref={frame}>
        <BakeryPoster />
        <span className="advert-corner">{text.corner}</span>
      </div>
      <footer>
        <svg viewBox="0 0 48 48" className="advert-ring" aria-hidden="true">
          <circle cx="24" cy="24" r="21" />
          <circle
            cx="24"
            cy="24"
            r="21"
            strokeDasharray={ROUND}
            strokeDashoffset={ROUND * (Math.max(0, left - 1) / SKIPS.adSeconds) * (done ? 0 : 1)}
          />
          {done ? (
            <path d="M15 24.500l6.500 6.500L33.500 18" />
          ) : (
            <text x="24" y="30">
              {left}
            </text>
          )}
        </svg>
        <output className="flex-1 font-semibold">
          {done ? text.done(SKIPS.perAd - 1) : text.wait}
        </output>
        {done ? (
          <MainButton onClick={() => endAdvert(true)}>
            {days > 0 ? skipText.skip(days) : text.take(SKIPS.perAd)}
          </MainButton>
        ) : (
          <SideButton onClick={() => endAdvert(false)}>{text.close}</SideButton>
        )}
      </footer>
    </dialog>
  );
}

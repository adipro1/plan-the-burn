import { useEffect, useRef, useState } from 'react';
import { useGame } from '../state/gameStore.ts';
import { useSave } from '../state/storage.ts';
import { en } from '../text/en.ts';
import { Credits } from './Credits.tsx';
import { MainButton, SideButton } from './MainButton.tsx';

/** The reward: the player's own name over the planet they just learned to miss. */
export function FoundedName() {
  const agency = useSave((s) => s.agency);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <header className="shade shade-tall-only pointer-events-none absolute inset-x-0 top-0 p-6 pr-16 md:top-0 md:pr-20 md:bottom-(--panel) md:right-auto md:flex md:w-1/2 md:flex-col md:justify-center md:p-20">
      <h1
        ref={heading}
        tabIndex={-1}
        className="radio-call text-5xl leading-tight font-medium tracking-tight wrap-anywhere outline-none md:text-7xl"
      >
        {agency}
      </h1>
      <p className="mt-3 text-lg text-muted">{en.founded.inOrbit}</p>
    </header>
  );
}

export function FoundedPanel() {
  const flyAgain = useGame((s) => s.flyAgain);
  const goToHeadquarters = useGame((s) => s.goToHeadquarters);
  const [credits, setCredits] = useState(false);
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
      <p className="hidden max-w-prose flex-1 basis-72 md:block">{en.founded.end}</p>
      <p className="basis-full md:hidden">{en.founded.phone}</p>
      <div className="flex w-full flex-wrap items-center gap-3 md:w-auto">
        <div className="contents md:hidden">{!embedded && <ShareButtons />}</div>
        <SideButton onClick={() => setCredits(true)}>{en.credits.open}</SideButton>
        <SideButton onClick={flyAgain}>{en.founded.again}</SideButton>
        <div className="hidden md:block">
          <MainButton onClick={goToHeadquarters}>{en.founded.headquarters}</MainButton>
        </div>
      </div>
      {credits && <Credits onClose={() => setCredits(false)} />}
    </section>
  );
}

/**
 * Inside another page, such as itch.io, the game only knows its own hidden address. Sharing
 * that would give out a wrong link, so the buttons are left out there.
 */
const embedded = window.self !== window.top;

function ShareButtons() {
  const [result, setResult] = useState<'copied' | 'notCopied' | null>(null);
  const url = window.location.origin + window.location.pathname;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setResult('copied');
    } catch {
      setResult('notCopied');
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text: en.founded.shareText, url });
    } catch {
      // The player closed the share sheet, which is fine.
    }
  };
  return (
    <>
      {'share' in navigator && (
        <SideButton onClick={() => void share()}>{en.founded.share}</SideButton>
      )}
      <SideButton onClick={() => void copy()}>
        <span aria-live="polite">{en.founded[result ?? 'copy']}</span>
      </SideButton>
    </>
  );
}

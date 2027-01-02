import { useEffect, useRef, useState } from 'react';
import { beginEuropa } from '../../game/company/europa/agency.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { europaStoryText } from '../../text/europa-story.ts';
import { Ship } from '../europa/draw/Ship.tsx';
import { WallView } from '../flight/MarsEnd.tsx';
import { paintEuropa } from '../flight/paintEuropa.ts';
import { MainButton } from '../MainButton.tsx';
import { useRest } from './carry.ts';
import { play } from './effects.ts';
import { starField } from './starField.tsx';
import { Start } from './openings.tsx';
import { useCompany } from './parts.tsx';
import { Talk } from './Talk.tsx';
import './opening.css';
import '../flight/marsEnd.css';
import './europaOpening.css';

const text = europaStoryText.opening;
/** The three promises come one after the other, ms. The button follows after the last one. */
const PROMISES = [900, 2500, 4100];
const SKY = starField(97, 260, 900);

/**
 * Chapter 5 begins in front of a picture that the player knows already. The look goes into it, the
 * lab is gone, and where nobody has ever been somebody draws a ship.
 */
export function EuropaOpening({ stage }: { stage: LandStage }) {
  useRest(stage, 700);
  const company = useCompany();
  const [page, setPage] = useState<0 | 1 | 2 | 3>(0);
  const box = useRef<HTMLDialogElement>(null);
  const moon = useRef<HTMLCanvasElement>(null);
  const print = useRef<HTMLCanvasElement>(null);
  /** Nobody speaks of a picture that is not there yet. */
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let gone = false;
    const [large, small] = [moon.current, print.current];
    if (!large || !small) return undefined;
    // A small one is there at once. The large one takes its place as soon as it is done.
    const first = document.createElement('canvas');
    first.width = first.height = 300;
    const hang = (picture: HTMLCanvasElement) => {
      const paper = small.getContext('2d');
      paper?.clearRect(0, 0, small.width, small.height);
      paper?.drawImage(picture, 0, 0, small.width, small.height);
      setShown(true);
    };
    paintEuropa(first, () => gone)
      .then(() => {
        if (gone) return undefined;
        hang(first);
        large.getContext('2d')?.drawImage(first, 0, 0, large.width, large.height);
        return paintEuropa(large, () => gone);
      })
      .then(() => {
        if (gone) return;
        hang(large);
        box.current?.setAttribute('data-moon', '');
      })
      .catch(console.error);
    return () => void (gone = true);
  }, []);
  useEffect(() => {
    if (page !== 2) return undefined;
    play('paper');
    const timers = PROMISES.map((ms) => setTimeout(() => play('stamp'), ms));
    return () => timers.forEach(clearTimeout);
  }, [page]);
  const turn = () => {
    if (page < 2) play('confirm');
    setPage((now) => (now < 3 ? ((now + 1) as 1 | 2 | 3) : now));
    // The button that was pressed is gone, so the keyboard goes on with the new one.
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('.action-tag')?.focus());
  };
  const letter = company.mars?.letter?.answer;
  return (
    <dialog
      ref={box}
      open
      aria-label={text.label}
      className="chapter opening europa-opening"
      data-page={page}
      data-shown={shown || undefined}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        begin();
      }}
    >
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="europa-space"
      >
        {SKY}
      </svg>
      <div className="mars-wall-room">
        <div className="europa-lab">
          <svg viewBox="0 0 1600 900" aria-hidden="true">
            <WallView photo={null} letter={letter !== undefined && letter !== null} />
          </svg>
          <figure className="mars-print">
            <div>
              <canvas ref={print} width={560} height={560} aria-hidden="true" />
            </div>
          </figure>
        </div>
        <canvas ref={moon} width={1080} height={1080} className="europa-moon" aria-hidden="true" />
        {page >= 2 && (
          <svg viewBox="-470 -250 940 530" aria-hidden="true" className="europa-dream">
            <Ship tools={[]} armour={1} tank />
          </svg>
        )}
      </div>
      {page < 3 && (
        <button type="button" className="opening-skip" onClick={begin}>
          {text.skip}
        </button>
      )}
      {page === 0 && shown && (
        <section className="guide land-sheet pops" aria-live="polite">
          <Talk
            title={text.wall[0]}
            text={text.wall[1]}
            aside={<MainButton onClick={turn}>{text.next}</MainButton>}
          />
        </section>
      )}
      {page === 1 && (
        <section className="europa-words" aria-live="polite">
          <h1>{text.moon[0]}</h1>
          <p>{text.moon[1]}</p>
          <MainButton onClick={turn}>{text.next}</MainButton>
        </section>
      )}
      {page === 2 && (
        <section className="europa-promise" aria-live="polite">
          {text.promise.map((line, i) => (
            <h1 key={line} style={{ animationDelay: `${String(PROMISES[i])}ms` }}>
              {line}
            </h1>
          ))}
          <div>
            <MainButton onClick={turn}>{text.next}</MainButton>
          </div>
        </section>
      )}
      {page === 3 && <Start number={5} line={text.line} button={text.begin} onBegin={begin} />}
    </dialog>
  );
}

function begin(): void {
  if (doIt(beginEuropa())) open('europa', { europaAt: 'draw' });
  else open(null);
}

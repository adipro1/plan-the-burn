import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ageOfMina } from '../../game/company/europa/agency.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { europaStoryText } from '../../text/europa-story.ts';
import { MainButton } from '../MainButton.tsx';
import { keepQuiet, useCarry } from '../agency/carry.ts';
import { play } from '../agency/effects.ts';
import { useCompany } from '../agency/parts.tsx';
import { MinaLooksUp } from './MinaLooksUp.tsx';
import './europaEnd.css';

const fetchWall = () => import('./WholeWay.tsx');
const WholeWay = lazy(fetchWall);

const text = europaStoryText.end;
/** The page stays black so long while it becomes night behind it, ms. */
const DARK = 1100;
/** Somebody switches off the lamps after so long, ms. */
const LAMPS = 4800;
/** The last words stand alone in the sky for so long, ms. */
const LAST = 8000;
const PAGES = ['quiet', 'dot', 'grade', 'asks', 'last', 'wall'] as const;

/**
 * The end of the story. It is night on the land, the signal has stopped, and everybody stands in
 * front of the hall where it all began. Then the whole way hangs on the wall once.
 */
export default function EuropaEnd({ stage, onClose }: { stage: LandStage; onClose: () => void }) {
  const company = useCompany();
  const [at, setAt] = useState(0);
  const page = PAGES[at] ?? 'wall';
  const night = useCarry((s) => s.night);
  const box = useRef<HTMLDialogElement>(null);
  // Nothing of this evening changes any more, whatever the game does meanwhile.
  const [{ end, ship, age, years }] = useState(() => {
    const mina = ageOfMina(company);
    return {
      end: company.europa?.end,
      ship: company.europa?.design?.name ?? '',
      age: mina,
      years: mina - 7,
    };
  });
  useEffect(() => {
    // She was as tall as a child when she asked for the first time.
    stage.vigil(Math.min(0.97, 0.64 + years * 0.036));
    // A slow computer needs its time for the first pictures of the night, and the page waits for them.
    let pictures = 0;
    const from = performance.now();
    let frame = requestAnimationFrame(function look(now) {
      pictures += 1;
      if (pictures > 6 && now - from > DARK) useCarry.setState({ night: true });
      else frame = requestAnimationFrame(look);
    });
    return () => {
      cancelAnimationFrame(frame);
      useCarry.setState({ night: false });
      stage.vigil(null);
    };
  }, [stage, years]);
  useEffect(() => {
    if (page === 'quiet') {
      if (!night) return undefined;
      const timer = setTimeout(() => {
        play('tap');
        stage.lampsOut();
      }, LAMPS);
      return () => clearTimeout(timer);
    }
    stage.lampsOut();
    if (page === 'asks') stage.lookUp('face');
    if (page !== 'last') return undefined;
    stage.lookUp('sky');
    const timer = setTimeout(() => setAt(PAGES.length - 1), LAST);
    return () => clearTimeout(timer);
  }, [page, stage, night]);
  // The wall is there before the last words have faded.
  useEffect(() => void fetchWall().catch(console.error), []);
  // Each page has a button of its own, so the keyboard goes along.
  useEffect(() => {
    if (page !== 'last') box.current?.querySelector<HTMLElement>('.action-tag')?.focus();
  }, [page]);
  const close = () => {
    // It was told here, and needs no moment of its own.
    useCarry.setState(({ told }) => ({ told: [...told, 'ocean'] }));
    keepQuiet();
    onClose();
  };
  const go = () => setAt((now) => Math.min(PAGES.length - 1, now + 1));
  if (!end) return null;
  if (page === 'wall')
    return (
      <Suspense fallback={<dialog open className="chapter europa-night" />}>
        <WholeWay stage={stage} onClose={close} />
      </Suspense>
    );
  const [title, about] =
    page === 'quiet'
      ? text.quiet
      : page === 'dot'
        ? text.dot(ship)
        : page === 'grade'
          ? text.grades[end.grade]
          : page === 'asks'
            ? [text.asks(age)[1], years > 0 ? text.remembers(years) : undefined]
            : [text.last, undefined];
  return (
    <dialog
      ref={box}
      open
      aria-label={text.label}
      className="chapter europa-night"
      data-page={page}
      data-night={night || undefined}
    >
      {page === 'asks' && <MinaLooksUp />}
      <section key={page} className="europa-says" aria-live="polite">
        {page === 'grade' && <p className="europa-lead">{text.hand[end.hand]}</p>}
        {page === 'asks' && <p className="europa-lead">{text.asks(age)[0]}</p>}
        <h1>{page === 'asks' ? `“${title ?? ''}”` : title}</h1>
        {about && <p className="europa-about">{about}</p>}
        {page !== 'last' && (
          <div className="europa-go">
            <MainButton onClick={go}>{page === 'asks' ? text.answer : text.next}</MainButton>
          </div>
        )}
      </section>
    </dialog>
  );
}

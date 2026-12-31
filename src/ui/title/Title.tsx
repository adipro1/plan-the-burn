import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { LandStage } from '../../render/land/LandStage.ts';
import {
  freeSlot,
  latestSlotNow,
  newAgency,
  playSlot,
  shelf,
  showTitle,
  useAgency,
} from '../../state/agencyStore.ts';
import type { Difficulty } from '../../game/company/state.ts';
import { readSlot, SLOTS } from '../../state/slots.ts';
import { isDev } from '../../state/devSwitch.ts';
import { useLand } from '../../state/landStore.ts';
import { agencyText } from '../../text/agency.ts';
import { landText } from '../../text/land.ts';
import { savesText, titleText as text } from '../../text/screens.ts';
import { date } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Talk } from '../agency/Talk.tsx';
import { More } from '../agency/parts.tsx';
import { JourneyStrip } from '../agency/JourneyNear.tsx';
import { JourneyCloth } from '../agency/JourneyPictures.tsx';
import { CHAPTERS } from '../../data/company/chapters.ts';
import { journeyText } from '../../text/journey.ts';
import { devText } from '../../text/dev.ts';
import { GamePatch } from './GamePatch.tsx';
import { Saves } from './Saves.tsx';

/**
 * The first thing that anybody sees: the patch of the game is sewn while the land is built. It
 * comes back when somebody goes on faster than the rest of the game arrives.
 */
export function Sewing({ waits, failed }: { waits: boolean; failed: boolean }) {
  const { loaded, progress } = useLand();
  const done = loaded && !waits;
  return (
    <div className="sewing" data-done={done || undefined} aria-hidden={done}>
      <div>
        <GamePatch sewn={done ? 1 : Math.max(0.03, progress)} />
        <output>{failed ? landText.failed : text.loading}</output>
      </div>
    </div>
  );
}

/** Only for whoever tests the game, and never in the file for itch.io. */
const DEV = import.meta.env['VITE_ITCH'] !== '1';
const DevMenu = DEV
  ? lazy(() => import('./DevMenu.tsx').then((all) => ({ default: all.DevMenu })))
  : null;

/** Early in the morning, with long shadows. Whoever starts to play gets their own hour back. */
const TITLE_HOUR = 7.2;
/** The view swings so far to each side, rad, once in so many seconds. */
const SWING = 0.075;
const ROUND = 80;

/** Lets the camera drift slowly over the land while the title is there. */
function useDrift(stage: LandStage): void {
  useLayoutEffect(() => {
    const { hour } = useLand.getState();
    useLand.setState({ hour: TITLE_HOUR });
    return () => useLand.setState({ hour });
  }, []);
  useEffect(() => {
    // Lower than usual, so that the island and the sky are in the picture.
    stage.turn(0, -0.09);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let frame = 0;
    let last = performance.now();
    let time = 0;
    const step = (now: number) => {
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      const before = Math.sin((time / ROUND) * 2 * Math.PI);
      time += seconds;
      stage.turn(SWING * (Math.sin((time / ROUND) * 2 * Math.PI) - before), 0);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      stage.visit(null);
    };
  }, [stage]);
}

const fresh = () => showTitle(freeSlot() === null ? 'saves' : 'new', freeSlot());

export function Title({ stage }: { stage: LandStage }) {
  const title = useAgency((s) => s.title);
  const company = useAgency((s) => s.company);
  const nav = useRef<HTMLElement>(null);
  useDrift(stage);
  // Behind the new game the field is empty, but the way back must still be there.
  const [known, setKnown] = useState(company);
  if (company && company !== known) setKnown(company);
  const [dev] = useState(() => DEV && isDev());
  const latest = latestSlotNow();
  const broken = SLOTS.some((slot) => readSlot(shelf, slot).kind === 'broken');
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const { title: page } = useAgency.getState();
      if (event.key === 'Escape' && page !== 'home') showTitle('home');
      const all = [...(nav.current?.querySelectorAll('button') ?? [])];
      const { activeElement } = document;
      // Whoever presses a key without having chosen anything means the first button.
      if (page === 'home' && event.key === 'Enter' && activeElement === document.body)
        all[0]?.click();
      const way = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (!way || (activeElement !== document.body && !nav.current?.contains(activeElement)))
        return;
      const at = all.findIndex((one) => one === activeElement);
      all[at < 0 ? 0 : (at + way + all.length) % all.length]?.focus();
      event.preventDefault();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);
  const toggle = (page: 'saves' | 'settings' | 'dev') => showTitle(title === page ? 'home' : page);
  return (
    <>
      <section className="pennant" aria-label={text.menu} data-page={title}>
        <Hem />
        <h1>
          <GamePatch />
        </h1>
        <nav ref={nav}>
          {latest !== null && known ? (
            <MainButton onClick={() => playSlot(latest)}>
              {text.goOn}
              <small>{text.where(known.name, date(known.day))}</small>
            </MainButton>
          ) : (
            <MainButton onClick={fresh}>{text.fresh}</MainButton>
          )}
          {latest !== null && (
            <button
              type="button"
              className="pennant-word"
              aria-current={title === 'new' || undefined}
              onClick={fresh}
            >
              {text.fresh}
            </button>
          )}
          <button
            type="button"
            className="pennant-word"
            aria-current={title === 'saves' || undefined}
            onClick={() => toggle('saves')}
          >
            {text.saves}
            {broken && title === 'home' && <small>{savesText.broken}</small>}
          </button>
          <button
            type="button"
            className="pennant-word"
            aria-current={title === 'settings' || undefined}
            onClick={() => toggle('settings')}
          >
            {text.settings}
          </button>
          {DEV && dev && (
            <button
              type="button"
              className="pennant-word"
              aria-current={title === 'dev' || undefined}
              onClick={() => toggle('dev')}
            >
              {devText.open}
            </button>
          )}
        </nav>
      </section>
      {title === 'saves' && <Saves />}
      {title === 'new' && <Start />}
      {title === 'dev' && DevMenu && (
        <Suspense>
          <DevMenu />
        </Suspense>
      )}
    </>
  );
}

/** The seam along the pennant. It has to know how long the cloth is. */
function Hem() {
  const svg = useRef<SVGSVGElement>(null);
  const [[wide, high], setSize] = useState([316, 560]);
  useLayoutEffect(() => {
    const element = svg.current?.parentElement;
    if (!element) return undefined;
    const watcher = new ResizeObserver(() => setSize([element.offsetWidth, element.offsetHeight]));
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);
  const [x, y] = [wide - 9, high - 51];
  return (
    <svg ref={svg} className="pennant-hem" aria-hidden="true">
      <path
        d={`M9 0V${String(y)}L${String(wide / 2)} ${String(high - 9.5)}L${String(x)} ${String(y)}V0`}
      />
    </svg>
  );
}

/** A new agency: its name, and how hard it should be for whoever wants to say. */
function Start() {
  const start = agencyText.start;
  const [name, setName] = useState<string>(start.suggestion);
  const [level, setLevel] = useState<Difficulty>('normal');
  return (
    <form
      className="guide beside land-sheet pops"
      onSubmit={(event) => {
        event.preventDefault();
        newAgency(name.trim() || start.suggestion, level);
      }}
    >
      <Talk title={start.title} text={start.text} mood="happy">
        <div className="mt-4 flex items-end gap-3">
          <label className="flex-1">
            {start.name}
            <input
              className="land-field mt-1"
              value={name}
              maxLength={30}
              onFocus={(event) => event.target.select()}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <SideButton onClick={() => showTitle('home')}>{text.back}</SideButton>
          <MainButton submit>{start.begin}</MainButton>
        </div>
        {/* Where this can lead, for whoever looks up from the name. Nothing has to be read or pressed. */}
        <JourneyCloth />
        <div className="start-way">
          <JourneyStrip names={CHAPTERS.map(({ key }) => key)} />
          <p>{journeyText.whole}</p>
        </div>
        <More label={`${start.difficulty}: ${start.levels[level][0].toLowerCase()}`}>
          <fieldset className="grid grid-cols-3 gap-3">
            {(Object.keys(start.levels) as Difficulty[]).map((key) => (
              <label key={key} className="option">
                <input
                  type="radio"
                  name="level"
                  checked={level === key}
                  onChange={() => setLevel(key)}
                />
                <b>{start.levels[key][0]}</b>
                <span>{start.levels[key][1]}</span>
              </label>
            ))}
          </fieldset>
        </More>
      </Talk>
    </form>
  );
}

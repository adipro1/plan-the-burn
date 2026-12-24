import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { chanceOfRocket } from '../../game/company/rocket/agency.ts';
import type { BuiltRocket, EngineFiring } from '../../game/company/rocket/hangar.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { ownNow, useLand } from '../../state/landStore.ts';
import { closeFiring } from '../../state/ownFlight.ts';
import { ownFlightText } from '../../text/own-flight.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import { price } from '../format.ts';
import { enlarged } from '../land/scale.ts';

const { stand: text } = ownFlightText;
/** The bar has room for the hard firing. */
const MOST = 1.25;

/** The engines on the stand: the seconds and the thrust, without React for every picture. */
export function OwnFiringNumbers({ stage }: { stage: LandStage }) {
  const clock = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLElement>(null);
  const [view, setView] = useState('');
  const dark = useLand((s) => s.dark);
  const firing = useAgency((s) => s.firing?.rocket.firings?.at(-1));
  const at = firing?.at ?? 0;
  useEffect(() => {
    let frame = 0;
    const write = () => {
      frame = requestAnimationFrame(write);
      const { t, power, beat } = ownNow;
      const seconds = String(t < 0 ? Math.ceil(-t) : Math.floor(Math.min(t, at)));
      const now = t < 0 ? `T−${seconds}` : `${seconds} s`;
      if (clock.current && clock.current.textContent !== now) clock.current.textContent = now;
      bar.current?.style.setProperty('--thrust', String(Math.min(1, power / MOST)));
      if (bar.current) bar.current.dataset['low'] = beat === 'cough' ? 'true' : '';
      setView(beat === 'calm' && t < at ? 'burning' : beat);
    };
    write();
    return () => cancelAnimationFrame(frame);
  }, [at]);
  if (dark) return null;
  return (
    <>
      <section className="land-panel flight-bar firing-bar">
        <p>
          <span ref={clock} className="text-2xl font-bold" />
        </p>
        <div>
          <span>{text.thrust}</span>
          <i ref={bar} style={{ '--full': 1 / MOST } as CSSProperties} />
        </div>
      </section>
      <output
        key={view}
        className="own-caption land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
      >
        {captionOf(view, firing)}
      </output>
      {view === 'again' && <p className="replay-mark">{ownFlightText.replay}</p>}
      <div className="absolute right-4 bottom-4">
        <SideButton onClick={() => stage.skipOwn()}>{ownFlightText.skip}</SideButton>
      </div>
    </>
  );
}

function captionOf(view: string, firing: EngineFiring | undefined): string {
  if (view === 'roar' && firing?.how === 'hard') return text.hard;
  if (view === 'calm' && firing?.end === 'found') return text.inTime;
  return text.captions[view] ?? '';
}

/** One line for everything that the firing has shown. */
export function findingsOf({ end, found, broke }: EngineFiring): string[] {
  const lines = [...new Set(found)].flatMap((kind) => text.found[kind] ?? []);
  if (broke) lines.push(text.broke);
  return end === 'clean' ? [text.clean] : lines;
}

const percent = (value: number) => String(Math.round(value * 100));

function Chance({ name, range }: { name: string; range: readonly [number, number] }) {
  const [low, high] = range;
  const [a, b] = [percent(low), percent(high)];
  return (
    <div className="firing-chance">
      <dt>{name}</dt>
      <dd>{a === b ? `${a} %` : text.between(a, b)}</dd>
      <i style={{ '--low': low, '--high': high } as CSSProperties} />
    </div>
  );
}

/** What came of a firing: what was found, what it took, and what it changes. */
export function FiringResult({
  rocket,
  firing,
  stage,
}: {
  rocket: BuiltRocket;
  firing: EngineFiring;
  stage: LandStage;
}) {
  const { end, days } = firing;
  const good = end !== 'exploded';
  useEffect(() => {
    stage.cover(400 * enlarged(), 0);
    const timer = good ? setTimeout(() => play('stamp'), 420) : undefined;
    return () => {
      clearTimeout(timer);
      stage.cover(0, 0);
    };
  }, [stage, good]);
  const before = chanceOfRocket({ ...rocket, firings: rocket.firings?.slice(0, -1) ?? [] });
  const title = text.title[end];
  return (
    <dialog
      open
      aria-label={title}
      className="outcome own-result firing-result land-sheet m-0 ml-auto text-text"
    >
      <h1 className="text-2xl">{title}</h1>
      <div className="firing-found" data-end={end}>
        {findingsOf(firing).map((line) => (
          <p key={line}>{line}</p>
        ))}
        {!good && <p>{text.better}</p>}
      </div>
      <dl className="firing-chances">
        <p>{text.chance}</p>
        <Chance name={text.before} range={before} />
        <Chance name={text.now} range={chanceOfRocket(rocket)} />
      </dl>
      <dl className="firing-costs">
        <div>
          <dt>{text.cost}</dt>
          <dd>{price(firing.price)}</dd>
        </div>
        <div>
          <dt>{text.took}</dt>
          <dd>{text.days(days)}</dd>
        </div>
      </dl>
      <div className="outcome-buttons">
        <MainButton onClick={() => stage.home(closeFiring)}>{ownFlightText.home}</MainButton>
      </div>
    </dialog>
  );
}

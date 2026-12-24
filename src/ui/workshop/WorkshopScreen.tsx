import { useEffect, useLayoutEffect, useRef } from 'react';
import type { LandStage } from '../../render/land/LandStage.ts';
import { open } from '../../state/agencyStore.ts';
import { workshopExtra } from '../../text/screens.ts';
import { workshopText as text } from '../../text/workshop.ts';
import { million } from '../format.ts';
import { useCompany } from '../agency/parts.tsx';
import { Patch } from '../agency/Patch.tsx';
import { play } from '../agency/effects.ts';
import { Bench } from './Bench.tsx';
import { Build } from './Build.tsx';
import type { InWorkshop } from './place.ts';

const nothing = () => undefined;

/** The room where satellites are built and tested. It fills the whole window. */
export function WorkshopScreen({ stage, what }: { stage: LandStage; what: InWorkshop }) {
  const room = useRef<HTMLDivElement>(null);
  const { workshop } = stage;
  useLayoutEffect(() => {
    stage.goToWorkshop(true);
    workshop.tell({ onSeat: () => play('snap') });
    return () => {
      stage.goToWorkshop(false);
      workshop.tell({ onSeat: nothing });
    };
  }, [stage, workshop]);
  // The satellite stands in the middle of what the panels leave free.
  useEffect(() => {
    const element = room.current;
    if (!element) return undefined;
    const measure = () => {
      const below = element.querySelector('.ws-bottom');
      const low = below ? window.innerHeight - below.getBoundingClientRect().top : 0;
      element.style.setProperty('--low', `${String(low)}px`);
      const label = element.querySelector('.ws-label')?.getBoundingClientRect().right ?? 0;
      const part = element.querySelector('.ws-part')?.getBoundingClientRect().left;
      workshop.cover(label, part === undefined ? 0 : window.innerWidth - part, 14, low);
    };
    const watcher = new ResizeObserver(measure);
    watcher.observe(element);
    for (const part of element.querySelectorAll('.ws-bottom')) watcher.observe(part);
    // The panel of a part comes and goes.
    const comings = new MutationObserver(measure);
    comings.observe(element, { childList: true });
    measure();
    return () => {
      watcher.disconnect();
      comings.disconnect();
    };
  }, [workshop]);
  const key =
    what.kind === 'build' ? `build ${String(what.contract.id)}` : `bench ${String(what.craft.id)}`;
  return (
    <div ref={room} className="ws">
      {what.kind === 'build' ? (
        <Build key={key} stage={stage} contract={what.contract} />
      ) : (
        <Bench key={key} stage={stage} craft={what.craft} />
      )}
    </div>
  );
}

/** Whose satellite this is, on the left, with the numbers that matter below. */
export function Label({
  mission,
  title,
  about,
  children,
}: {
  mission: string | null;
  title: string;
  about?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="ws-label land-sheet">
      <header>
        {mission && <Patch mission={mission} size={46} />}
        <div className="min-w-0">
          <h1 className="text-lg">{title}</h1>
          {about && <p className="text-sm text-muted">{about}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

/** The money and the way out. */
export function Corner() {
  const { money } = useCompany();
  return (
    <div className="ws-corner land-sheet">
      <p>
        {text.bank} <b>{million(money)}</b>
      </p>
      <button
        type="button"
        aria-label={text.close}
        onClick={() => open(null)}
        className="side-button"
      >
        {workshopExtra.leave}
      </button>
    </div>
  );
}

/** The patch on the client's crate is the same picture as on the page. */
export function usePatchOnCrate(stage: LandStage, mission: string | null): void {
  useEffect(() => {
    const drawn = document.querySelector('.ws-label svg');
    if (!drawn || mission === null) return undefined;
    const copy = drawn.cloneNode(true) as SVGElement;
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    copy.setAttribute('width', '256');
    copy.setAttribute('height', '256');
    const picture = new Image(256, 256);
    let wanted = true;
    picture.addEventListener('load', () => {
      if (!wanted) return;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      canvas.getContext('2d')?.drawImage(picture, 0, 0, 256, 256);
      stage.workshop.setPatch(canvas);
    });
    const code = new XMLSerializer().serializeToString(copy);
    picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(code)}`;
    return () => {
      wanted = false;
    };
  }, [stage, mission]);
}

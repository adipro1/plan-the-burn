import { type ReactNode, useCallback, useEffect, useRef } from 'react';
import { CATALOGUE, SLOTS, type Slot } from '../data/parts.ts';
import type { ResearchId } from '../data/research.ts';
import { STANDARD_GRAVITY } from '../data/bodies.ts';
import { type Performance, assemble, betterDesign, canFly, performance } from '../game/craft.ts';
import { exhaustSpeed } from '../sim/burn.ts';
import { useGame } from '../state/gameStore.ts';
import { scene, sidePanels, workshopCamera } from '../state/scene.ts';
import { useSave } from '../state/storage.ts';
import { en } from '../text/en.ts';
import { MainButton, SideButton } from './MainButton.tsx';
import { typicalMiss } from '../game/miss.ts';
import { degrees, duration, kg, km, metresPerSecond, percent } from './format.ts';
import { PartPicture, partName, partSpec } from './parts.tsx';

// What the player can do never changes, so nothing has to watch it.
const { chooseSlot, choosePart, fly, goToHeadquarters, study } = useGame.getState();

/** A tank with less than this to spare is worth a warning, share of the need. */
const TIGHT = 0.1;

/** Where the player builds. The craft stands in the middle, and every change shows on it. */
export function Workshop() {
  const ready = useGame((s) => s.workshopReady);
  const job = useGame((s) => s.job);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const measure = useCallback((root: HTMLDivElement) => {
    const watcher = new ResizeObserver(() => {
      sidePanels.left = root.querySelector<HTMLElement>('.side-left')?.offsetWidth ?? 0;
      sidePanels.right = root.querySelector<HTMLElement>('.side-right')?.offsetWidth ?? 0;
    });
    watcher.observe(root);
    return () => watcher.disconnect();
  }, []);
  return (
    <div
      ref={measure}
      className="absolute inset-0 grid grid-cols-[minmax(19rem,23rem)_1fr_minmax(17rem,20rem)]"
    >
      <LookAround />
      <section
        aria-label={en.workshop.parts}
        className="side side-left relative flex min-h-0 flex-col px-5 pt-7"
      >
        <div className="px-2">
          <h1
            ref={heading}
            tabIndex={-1}
            className="text-2xl font-medium tracking-tight outline-none"
          >
            {en.missions[job.id].name}
          </h1>
          <p className="mt-1 text-sm text-muted">{en.missions[job.id].goal}</p>
        </div>
        <div className="mt-5 min-h-0 flex-1 overflow-y-auto pb-6">
          {SLOTS.map((slot) => (
            <SlotParts key={slot} slot={slot} />
          ))}
        </div>
      </section>
      <div className="pointer-events-none relative grid place-items-center text-muted">
        {!ready && en.workshop.loading}
      </div>
      <Numbers />
    </div>
  );
}

/** The space around the craft: drag to walk around it, click on a part to change it. */
function LookAround() {
  const grip = useRef<{ x: number; y: number; moved: number } | null>(null);
  useEffect(() => {
    Object.assign(workshopCamera, { turn: 0.5, up: 0.12, zoom: 1, touched: false });
  }, []);
  return (
    <div
      className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        grip.current = { x: event.clientX, y: event.clientY, moved: 0 };
      }}
      onPointerMove={(event) => {
        const held = grip.current;
        if (!held) return;
        const [dx, dy] = [event.clientX - held.x, event.clientY - held.y];
        grip.current = {
          x: event.clientX,
          y: event.clientY,
          moved: held.moved + Math.abs(dx) + Math.abs(dy),
        };
        workshopCamera.touched = true;
        workshopCamera.turn -= dx * 0.007;
        workshopCamera.up = Math.min(1.1, Math.max(-0.32, workshopCamera.up + dy * 0.005));
      }}
      onPointerUp={(event) => {
        const slot =
          grip.current && grip.current.moved < 5
            ? scene.slotAt(event.nativeEvent.offsetX, event.nativeEvent.offsetY)
            : null;
        if (slot) chooseSlot(slot);
        grip.current = null;
      }}
      onWheel={(event) => {
        const zoom = workshopCamera.zoom * Math.exp(event.deltaY * 0.001);
        workshopCamera.zoom = Math.min(1.35, Math.max(0.5, zoom));
      }}
    />
  );
}

/** One place in the craft. When it is chosen, all parts that fit there are shown. */
function SlotParts({ slot }: { slot: Slot }) {
  const design = useGame((s) => s.design);
  const open = useGame((s) => s.slot === slot);
  const research = useSave((s) => s.research);
  const parts = Object.entries(
    CATALOGUE[slot] as Record<string, { mass: number; cost: number; needs?: ResearchId }>,
  );
  const chosen = parts.find(([id]) => id === design[slot]);
  return (
    <div className="border-t border-muted/25">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => chooseSlot(slot)}
        className="flex min-h-13 w-full items-center gap-3 rounded-sm px-2 text-left hover:bg-text/5"
      >
        <span className="w-20 text-muted">{en.parts.slots[slot]}</span>
        <span className="flex-1 font-medium">{partName(slot, design[slot])}</span>
        <span className="font-mono text-sm text-muted tabular-nums">
          {en.headquarters.credits(chosen?.[1].cost ?? 0)}
        </span>
      </button>
      {open && (
        <div role="radiogroup" aria-label={en.parts.slots[slot]} className="pb-3">
          {parts.map(([id, { mass, cost, needs }]) => {
            const locked = needs !== undefined && !research.includes(needs);
            // A locked part has nothing to choose, but a way to what it needs.
            const Row = locked ? 'div' : 'label';
            return (
              <Row
                key={id}
                className={`part flex items-center gap-3 rounded-sm px-2 py-1 ${locked ? '' : 'cursor-pointer hover:bg-text/5'} has-checked:bg-text/10 has-focus-visible:outline-2`}
              >
                <input
                  type="radio"
                  name={slot}
                  className="sr-only"
                  checked={design[slot] === id}
                  disabled={locked}
                  onChange={() => choosePart(slot, id)}
                  aria-label={partName(slot, id)}
                />
                <PartPicture
                  slot={slot}
                  part={id}
                  className={`size-16 ${locked ? 'opacity-35 grayscale' : ''}`}
                />
                <span className="flex-1">
                  <span className={`block font-medium ${locked ? 'text-muted' : ''}`}>
                    {partName(slot, id)}
                  </span>
                  <span className="block text-xs text-muted">
                    {locked ? (
                      <button
                        type="button"
                        onClick={() => study(needs)}
                        className="-my-2 py-2 text-left underline underline-offset-4 hover:text-text"
                      >
                        {en.workshop.needs(en.research.nodes[needs].name)}
                      </button>
                    ) : (
                      partSpec(slot, id)
                    )}
                  </span>
                </span>
                <span className="text-right font-mono text-xs text-muted tabular-nums">
                  <span className={`block text-sm ${locked ? '' : 'text-text'}`}>
                    {en.headquarters.credits(cost)}
                  </span>
                  {kg(mass)}
                </span>
              </Row>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Numbers() {
  const job = useGame((s) => s.job);
  const design = useGame((s) => s.design);
  const ambitious = useGame((s) => s.ambitious);
  const { cap, goal } = (ambitious && job.ambitious) || job.standard;
  const expected = typicalMiss(job, design, goal);
  const inexact = expected !== null && expected.miss > expected.allowed * 0.8;
  const result = performance(job, design, cap);
  const guidance = CATALOGUE.guidance[design.guidance];
  const text = en.workshop;
  const heavy = result.loadedMass > result.maxLoadedMass;
  const expensive = result.cost > cap;
  const weak = result.deltaV < result.need;
  return (
    <section aria-label={text.numbers} className="side side-right relative flex min-h-0 flex-col">
      <div className="fade-low min-h-0 flex-1 overflow-y-auto p-7 pt-20 pb-4">
        <Bar
          label={text.deltaV}
          value={text.deltaVOf(metresPerSecond(result.deltaV), metresPerSecond(result.need))}
          share={result.deltaV / result.need}
          mark
          bad={weak}
          large
        />
        <Bar
          label={text.mass}
          value={text.of(kg(result.loadedMass), kg(result.maxLoadedMass))}
          share={result.loadedMass / result.maxLoadedMass}
          bad={heavy}
        />
        <Bar
          label={text.cost}
          value={text.of(en.headquarters.credits(result.cost), en.headquarters.credits(cap))}
          share={result.cost / cap}
          bad={expensive}
        />
        <dl className="mt-1 text-sm">
          <Line label={text.burnTime}>{duration(result.burnTime)}</Line>
          <Line label={text.error}>
            {percent(guidance.cutoff)}, {degrees(guidance.pointing)}
          </Line>
          {expected && (
            <>
              <Line label={text.miss}>
                <span className={inexact ? 'text-danger' : ''}>{km(expected.miss)}</span>
              </Line>
              <Line label={text.missAllowed}>{km(expected.allowed)}</Line>
            </>
          )}
          <Line label={text.power}>
            {Number.isFinite(result.endurance) ? duration(result.endurance) : en.parts.powerEndless}
          </Line>
        </dl>
        <Equation />
      </div>
      <div className="border-t border-muted/20 px-7 py-5 short:py-3">
        <p className="mb-4 short:mb-3" aria-live="polite" data-testid="advice">
          <Advice result={result} inexact={inexact} />
        </p>
        <div className="flex flex-wrap gap-3">
          <MainButton onClick={fly} disabled={!canFly(result)} quiet={weak}>
            {text.fly}
          </MainButton>
          <SideButton onClick={goToHeadquarters}>{text.back}</SideButton>
        </div>
      </div>
    </section>
  );
}

function Bar({
  label,
  value,
  share,
  bad,
  mark = false,
  large = false,
}: {
  label: string;
  value: string;
  share: number;
  bad: boolean;
  /** The limit is something to reach, not something to stay under. */
  mark?: boolean;
  large?: boolean;
}) {
  // A bar that has to be filled ends a little after its mark, so that spare Δv can be seen.
  const scale = mark ? 0.72 : 1;
  return (
    <div className="mb-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="text-muted">{label}</span>
        <span className={`font-mono tabular-nums ${bad ? 'text-danger' : ''}`}>{value}</span>
      </div>
      <div className={`relative mt-2 bg-text/12 ${large ? 'h-3' : 'h-1.5'}`}>
        <div
          className={`h-full transition-[width] duration-300 ${bad ? 'bg-danger' : 'bg-text'}`}
          style={{ width: `${Math.min(1, share * scale) * 100}%` }}
        />
        {mark && (
          <span
            className="absolute -top-1.5 -bottom-1.5 w-0.5 bg-text"
            style={{ left: `${scale * 100}%`, outline: '2px solid var(--color-ground)' }}
          />
        )}
      </div>
    </div>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 border-t border-muted/20 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-mono tabular-nums">{children}</dd>
    </div>
  );
}

/** Whether the craft can do the job, and if not, the one change that helps. */
function Advice({ result, inexact }: { result: Performance; inexact: boolean }) {
  const job = useGame((s) => s.job);
  const design = useGame((s) => s.design);
  const research = useSave((s) => s.research);
  const { advice } = en.workshop;
  const { problems, deltaV, need, cap } = result;
  if (problems.length === 0) {
    if (inexact) return advice.inexact;
    const spare = metresPerSecond(deltaV - need);
    return deltaV < need * (1 + TIGHT) ? advice.tight(spare) : advice.good(spare);
  }
  const what = [
    ...(problems.includes('too-weak') ? [advice.weak(metresPerSecond(need - deltaV + 0.5))] : []),
    ...(problems.includes('too-heavy')
      ? [advice.heavy(kg(result.loadedMass - result.maxLoadedMass))]
      : []),
    ...(problems.includes('too-expensive')
      ? [advice.expensive(en.headquarters.credits(result.cost - cap))]
      : []),
  ];
  const swap = betterDesign(job, design, cap, research);
  return [
    ...what,
    swap
      ? advice.swap(en.parts.slots[swap.slot].toLowerCase(), partName(swap.slot, swap.part))
      : advice.none,
  ].join(' ');
}

/** The rocket equation, with the player's own numbers in it. */
function Equation() {
  const job = useGame((s) => s.job);
  const design = useGame((s) => s.design);
  const text = en.workshop.equation;
  const craft = assemble(design, job.payload);
  const speed = exhaustSpeed(craft.isp);
  const full = craft.dryMass + craft.propellant;
  return (
    <details className="mt-6 border-t border-muted/25 pt-3 text-sm">
      <summary className="min-h-8 cursor-pointer">{text.open}</summary>
      <p className="mt-1">{text.words}</p>
      <p className="mt-3 font-mono text-xs leading-relaxed text-muted">
        {text.exhaust(`${craft.isp} s`, metresPerSecond(craft.isp * STANDARD_GRAVITY))}
      </p>
      <p className="mt-1 font-mono text-xs leading-relaxed">
        {text.result(
          metresPerSecond(speed),
          kg(full),
          kg(craft.dryMass),
          metresPerSecond(speed * Math.log(full / craft.dryMass)),
        )}
      </p>
    </details>
  );
}

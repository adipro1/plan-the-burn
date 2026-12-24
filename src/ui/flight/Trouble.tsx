import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { TROUBLES } from '../../data/company/troubles.ts';
import { EFFECTS } from '../../data/company/extras.ts';
import { owns } from '../../game/company/extras.ts';
import { IDLE } from '../../game/company/flightPlan.ts';
import { perk } from '../../game/company/land.ts';
import type { FlightPlan, Supplier } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { useLand } from '../../state/landStore.ts';
import { partText } from '../../text/agency.ts';
import { originText } from '../../text/crew.ts';
import { flightText as text, troubleText, verdictText } from '../../text/flight.ts';
import { Face, type Mood } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import { useCompany } from '../agency/parts.tsx';
import { million, percent } from '../format.ts';
import { answer, planOf, speaker } from './film.ts';

/** Time to decide, s. Whoever has trained in the old bus has a little more. */
const TIME = 14;
/** The clock begins when the card has come in, s. It is the time in the styles and a little more. */
const SETTLES = 0.4;
/** How long the answer of the crew stays, ms. */
const HEARD = 5200;

/** Trouble in flight: somebody says what is wrong, and the player has a few seconds to answer. */
export function Trouble({ stage }: { stage: LandStage }) {
  const asking = useLand((s) => s.asking);
  const after = useAgency((s) => s.after);
  const plan = planOf(after, after?.reports.at(-1));
  const [heard, setHeard] = useState<{ line: string; good: boolean } | null>(null);
  const decide = (key: string) => {
    answer(stage, key);
    const now = useAgency.getState().after;
    const report = now?.reports.at(-1);
    if (!plan?.trouble || !report) return;
    // A half success that was chosen is good news too.
    const chosen = plan.options.find((one) => one.key === key);
    const good = plan.dice < (chosen?.chance ?? (report.outcome === 'success' ? 1 : 0));
    setHeard({ line: verdictText(plan.trouble, key, good), good });
    if (!good) play('wrong');
  };
  useEffect(() => {
    if (!heard) return undefined;
    const timer = setTimeout(() => setHeard(null), HEARD);
    return () => clearTimeout(timer);
  }, [heard]);
  if (asking && plan?.trouble) return <Question plan={plan} onAnswer={decide} />;
  if (heard?.line) return <Heard line={heard.line} mood={heard.good ? 'happy' : 'worried'} />;
  return null;
}

/** One line on the radio. */
function Heard({ line, mood }: { line: string; mood: Mood }) {
  const who = speaker(useCompany());
  return (
    <section className="heard land-sheet pops" aria-live="polite">
      <span className="heard-face">
        <Face portrait={who.portrait} mood={mood} />
      </span>
      <div>
        <p className="text-sm font-semibold text-sky">{who.short}</p>
        <p className="title text-lg">{line}</p>
      </div>
    </section>
  );
}

function Question({ plan, onAnswer }: { plan: FlightPlan; onAnswer: (key: string) => void }) {
  const company = useCompany();
  const who = speaker(company);
  const words = troubleText(plan.trouble ?? '');
  const time =
    TIME +
    (owns(company, 'simulator') ? EFFECTS.simulator.seconds : 0) +
    (perk(company, 'control')?.seconds ?? 0);
  const sign = plan.sign === undefined ? undefined : words?.signs[plan.sign];
  const ring = useRef<SVGCircleElement>(null);
  const seconds = useRef<HTMLSpanElement>(null);
  const send = useEffectEvent(onAnswer);
  const { options } = plan;
  const costs = (key: string) =>
    TROUBLES[plan.trouble ?? '']?.choices.find((one) => one.key === key)?.money ?? 0;

  useEffect(() => {
    play('alarm');
    let left = time;
    let last = performance.now();
    let whole = time;
    let settles = SETTLES;
    let frame = 0;
    const tick = (now: number) => {
      // Nobody loses time while the page is in the background.
      const passed = document.hidden ? 0 : Math.min(0.5, (now - last) / 1000);
      if (settles > 0) settles -= passed;
      else left -= passed;
      last = now;
      const share = Math.max(0, left / time);
      if (ring.current) {
        ring.current.style.strokeDashoffset = String(1 - share);
        ring.current.dataset['late'] = String(left < 3);
      }
      const shown = Math.max(0, Math.ceil(left));
      if (seconds.current) seconds.current.textContent = String(shown);
      if (shown < whole) {
        whole = shown;
        play('tick');
      }
      if (left <= 0) return send(IDLE);
      frame = requestAnimationFrame(tick);
      return undefined;
    };
    frame = requestAnimationFrame(tick);
    const press = (event: KeyboardEvent) => {
      const picked = options[Number(event.key) - 1];
      if (picked) send(picked.key);
    };
    window.addEventListener('keydown', press);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', press);
    };
  }, [options, time]);

  if (!words) return null;
  return (
    <>
      <div className="alarm-rim" aria-hidden="true" />
      <section className="trouble land-sheet" role="alertdialog" aria-label={words.says}>
        <header className="trouble-head">
          <span className="trouble-face">
            <Face portrait={who.portrait} mood="worried" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-danger">
              {who.name}
              {plan.part !== undefined && <About part={plan.part} supplier={plan.supplier} />}
            </p>
            <h1 className="text-2xl">{words.says}</h1>
            {sign && <p className="trouble-sign">{sign}</p>}
          </div>
          <div className="trouble-clock" role="timer" aria-label={text.asks.timer}>
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="27" />
              <circle ref={ring} cx="32" cy="32" r="27" pathLength={1} />
            </svg>
            <span ref={seconds}>{time}</span>
          </div>
        </header>
        <div className="trouble-choices" data-many={options.length}>
          {options.map(({ key, says }) => {
            const [name, price] = words.choices[key] ?? [key, ''];
            return (
              <button
                key={key}
                type="button"
                className="trouble-choice"
                onClick={() => onAnswer(key)}
                data-silent
              >
                <span className="title text-lg">{name}</span>
                <span className="trouble-price">
                  {price}
                  {costs(key) > 0 && (
                    <b className="trouble-costs">{text.asks.costs(million(costs(key)))}</b>
                  )}
                </span>
                <span className="trouble-odds">
                  <span className="trouble-gauge" aria-hidden="true">
                    <span style={{ width: `${String(says * 100)}%` }} data-low={says < 0.5} />
                  </span>
                  {says === 1 ? text.asks.sure : text.asks.says(who.short, percent(says))}
                </span>
              </button>
            );
          })}
        </div>
        <p className="trouble-idle">{text.asks.idle}</p>
      </section>
    </>
  );
}

/** The part that it is about, and for second-hand ones also where they come from. */
function About({ part, supplier }: { part: string; supplier: Supplier | undefined }) {
  // Cargo has its own story, and the client has told it already.
  if (part === 'cargo') return null;
  return (
    <span className="ml-3 font-medium text-muted">
      {text.asks.about(partText(part).name, supplier === 'surplus' ? originText(part) : '')}
    </span>
  );
}

import { useMemo, useState } from 'react';
import { CASES } from '../../data/company/troubles.ts';
import type { FlightReport } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { LaunchView } from '../../render/land/LaunchView.ts';
import { isBlast, troubleAt } from '../../render/land/fate.ts';
import { flightText } from '../../text/flight.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Face } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import { useCompany } from '../agency/parts.tsx';
import { countdown } from '../format.ts';
import { speaker } from './film.ts';
import { Snapshot } from './Snapshot.tsx';
import { SuspectDrawing } from './Suspect.tsx';

const text = flightText.hunt;

/** A small puzzle after a loss: four clues on the table, three parts under suspicion. */
export function Hunt({
  report,
  stage,
  photo,
  onGuess,
  onClose,
}: {
  report: FlightReport;
  stage: LandStage;
  photo: HTMLCanvasElement | undefined;
  onGuess: (suspect: string | null) => void;
  onClose: () => void;
}) {
  const who = speaker(useCompany());
  // The case stays on the table after the answer.
  const [cause] = useState(report.cause ?? '');
  const [guess, setGuess] = useState<string | null>(null);
  const info = CASES[cause];
  const words = text.cases[cause];
  if (!info || !words) return null;
  const { suspects, guilty } = info;
  const right = guess === guilty;
  const pick = (part: string) => {
    if (guess !== null) return;
    setGuess(part);
    onGuess(part);
    play(part === guilty ? 'confirm' : 'wrong');
  };
  return (
    <div className="hunt">
      <section className="hunt-table land-sheet" aria-label={text.title}>
        <header className="flex items-start justify-between gap-6">
          <div aria-live="polite">
            <h1 className="text-2xl">
              {guess === null ? text.title : right ? text.right : text.wrong}
            </h1>
            <p className="mt-1 text-lg">{guess === null ? text.text : words.truth}</p>
          </div>
          {guess === null ? (
            <SideButton
              onClick={() => {
                onGuess(null);
                onClose();
              }}
            >
              {text.skip}
            </SideButton>
          ) : (
            <MainButton onClick={onClose}>{text.goOn}</MainButton>
          )}
        </header>
        <div className="hunt-clues">
          <Strip launch={stage.launch} report={report} cause={cause} reading={words.reading} />
          {photo ? (
            <figure className="clue polaroid">
              <Snapshot from={photo} />
              <p>{text.photo}</p>
            </figure>
          ) : (
            <Note line={words.note} />
          )}
          <div className={`clue witness ${photo ? '' : 'col-span-2'}`}>
            <span>
              <Face portrait={who.portrait} mood="worried" />
            </span>
            <div>
              <p className="text-sm font-semibold text-sky">{who.short}</p>
              <p>{words.witness}</p>
            </div>
          </div>
          {photo && <Note line={words.note} />}
        </div>
        <div className="suspects" data-right={guess === guilty}>
          {suspects.map((part) => (
            <button
              key={part}
              type="button"
              className="suspect title"
              disabled={guess !== null}
              data-fate={guess === null ? undefined : part === guilty ? 'guilty' : 'free'}
              data-picked={guess === part || undefined}
              onClick={() => pick(part)}
              data-silent
            >
              <SuspectDrawing part={part} />
              {text.parts[part]}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

const Note = ({ line }: { line: string }) => (
  <div className="clue logbook">
    <h2>{text.note}</h2>
    <p>{line}</p>
  </div>
);

const WIDE = 560;
const LANE = 62;
/** The flight takes this share of the strip. What came after it is squeezed into the rest. */
const RIDE = 0.72;

/** Where the reading goes wrong, as a share of the strip, for causes that show late or early. */
const TURNS: Readonly<Record<string, number>> = {
  'stuck-panel': RIDE + 0.03,
  'lost-direction': RIDE + 0.02,
  'cracked-pipe': 0.72,
  'loose-strut': 0.62,
  'dead-bolt': 0.9,
  'bad-injector': 0.74,
  'cracked-nozzle': 0.9,
};

/** The last data of the flight: how hard it shook, and one reading that gives the part away. */
function Strip({
  launch,
  report,
  cause,
  reading,
}: {
  launch: LaunchView;
  report: FlightReport;
  cause: string;
  reading: string;
}) {
  const { shaking, value, end, ride, loud } = useMemo(
    () => draw(launch, report, cause),
    [launch, report, cause],
  );
  return (
    <div className="clue strip">
      <svg viewBox={`0 0 ${String(WIDE)} 178`} role="img" aria-label={text.strip}>
        <g fill="none" stroke="#b4c4a6" strokeWidth="1">
          <path
            d={`M0 ${String(18 + LANE)}H${String(WIDE)}M0 ${String(96 + LANE)}H${String(WIDE)}`}
          />
          {Array.from({ length: 15 }, (_, i) => (
            <path key={i} d={`M${String(i * 40)} 18V158`} strokeOpacity="0.45" />
          ))}
        </g>
        <text x="4" y="13">
          {text.shook}
        </text>
        <path
          d={shaking}
          transform="translate(0 18)"
          fill="none"
          stroke="#2c5d8f"
          strokeWidth="1.600"
        />
        <text x="4" y="92">
          {reading}
        </text>
        <path
          d={value}
          transform="translate(0 96)"
          fill="none"
          stroke="#c23b22"
          strokeWidth="2.400"
        />
        <path d={`M${String(ride)} 18V158`} stroke="#1d2a22" strokeDasharray="3 3" />
        <text x="4" y="174">
          {text.clock.from}
        </text>
        <text x={WIDE - 4} y="174" textAnchor="end">
          {loud ? `${text.clock.loud}, T+${countdown(end)}` : text.clock.end}
        </text>
      </svg>
    </div>
  );
}

const noise = (i: number) => Math.sin(i * 12.9898) * Math.sin(i * 78.233 + 1.3);

function draw(launch: LaunchView, { ending, trouble }: FlightReport, cause: string) {
  const { events } = launch.ascent;
  // Reports of older saves do not say what went wrong first.
  const loud =
    ending !== undefined && isBlast(ending) && troubleAt(trouble ?? null, events) < Infinity;
  // The strip ends with the last number that came down.
  const end = loud ? troubleAt(trouble ?? null, events) + 3.4 : events.release;
  const ride = loud ? 1 : RIDE;
  /** What the air and the engines do to everything on board, from the flight that was calculated. */
  const shake = (share: number) => {
    if (share > ride) return 0;
    const t = (share / ride) * end;
    const { pressure, throttle } = launch.state(t);
    const jolts = [events.boosterCutoff, events.separation, events.upperIgnition, events.fairing];
    const jolt = jolts.reduce((sum, at) => sum + Math.exp(-(((t - at) / 2.5) ** 2)), 0);
    return Math.min(1, (pressure / 29) * 0.74 + throttle * 0.12 + 0.5 * jolt);
  };
  const hardest = loud ? 0.5 : (60 / end) * ride;
  const turn = TURNS[cause] ?? (CASES[cause]?.trace === 'jump' ? hardest : ride + 0.02);
  const trace = CASES[cause]?.trace ?? 'sink';
  const read = (share: number, i: number) => {
    const late = Math.max(0, share - turn);
    const after = late / Math.max(0.05, 1 - turn);
    const calm = 0.012 * noise(i);
    switch (trace) {
      // It flickers when it shakes hardest, and then it is gone.
      case 'jump':
        return late <= 0
          ? 0.8 + calm
          : after < 0.2
            ? noise(i * 3) > 0.05
              ? 0.78
              : 0.08
            : 0.04 + calm;
      case 'heat':
        return 0.22 + calm + 0.72 * Math.min(1, after * 1.15) ** 1.4;
      case 'cold':
        return 0.62 + calm - 0.58 * Math.min(1, after * 1.3) ** 0.7;
      case 'sink':
        return 0.88 + calm - 0.84 * Math.min(1, after) ** 0.85;
      case 'wobble':
        return 0.5 + calm + 0.44 * Math.min(1, after * 1.5) * Math.sin(late * 95);
      case 'spike':
        return after <= 0
          ? 0.2 + calm
          : after < 0.35
            ? 0.2 + 0.75 * Math.sin((after / 0.35) * Math.PI)
            : 0.05 + calm;
    }
  };
  const line = (value: (share: number, i: number) => number, steps: number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const share = i / steps;
      const y = LANE * (1 - Math.min(1, Math.max(0, value(share, i))));
      return `${i ? 'L' : 'M'}${(share * WIDE).toFixed(1)} ${y.toFixed(1)}`;
    }).join('');
  return {
    loud,
    end,
    ride: ride * WIDE,
    shaking: line((share, i) => 0.5 + 0.49 * shake(share) * noise(i * 1.7), 420),
    value: line(read, 220),
  };
}

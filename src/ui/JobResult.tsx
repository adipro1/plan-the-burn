import { useEffect, useRef } from 'react';
import type { Goal } from '../data/missions.ts';
import type { Outcome } from '../game/mission.ts';
import { FULL_MARKS } from '../game/score.ts';
import { rocketDeltaV } from '../sim/burn.ts';
import { useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { en } from '../text/en.ts';
import { MainButton, SideButton } from './MainButton.tsx';
import { km, metresPerSecond } from './format.ts';
import { outcomeWords, rangeWords } from './words.ts';

// What the player can do never changes, so nothing has to watch it.
const { correct } = useFlight.getState();
const { flyAgain, goToHeadquarters, accept } = useGame.getState();

const MARKS = ['accuracy', 'propellant', 'budget', 'tries'] as const;

/** What would raise the score the most. A craft that burned up cannot be corrected. */
function advice(mark: (typeof MARKS)[number], goal: Goal, outcome: Outcome): string {
  const { most } = en.result;
  if (mark !== 'accuracy') return most[mark];
  const { lowest, highest } = goal;
  if (lowest.from === -Infinity) return most.depth(km(lowest.best));
  const off = Math.max(
    Math.abs(outcome.lowest - lowest.best),
    Math.abs(outcome.highest - highest.best),
  );
  return most.accuracy(km(off));
}

/** After every flight for a client: what happened, what it was worth, and what to do next. */
export function JobResult() {
  const outcome = useFlight((s) => s.flownOutcome);
  const flown = useFlight((s) => s.flown);
  const score = useFlight((s) => s.score);
  const promised = useFlight((s) => s.promised);
  const goal = useFlight((s) => s.terms.goal);
  const craft = useFlight((s) => s.setup.craft);
  const gained = useGame((s) => s.gained);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  if (!outcome || !flown) return null;

  const text = en.result;
  const words = outcomeWords(outcome, goal, Math.round(flown.end.t / 60));
  const left = rocketDeltaV(craft.isp, craft.dryMass + flown.propellantLeft, craft.dryMass);
  const mayCorrect = !score && !flown.over && left > 1;
  const empty = flown.burns.some((burn) => burn.ranOut);
  // The one thing that would raise the score the most.
  const weakest = score
    ? [...MARKS].toSorted((a, b) => FULL_MARKS[b] - score[b] - (FULL_MARKS[a] - score[a]))[0]
    : undefined;
  return (
    <section
      aria-label={text.label}
      className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4"
    >
      <div className="max-w-prose flex-1 basis-72">
        <h2 ref={heading} tabIndex={-1} className="text-xl font-medium outline-none">
          {score
            ? text.jobGood
            : outcome.verdict === 'falls'
              ? text.jobFalls
              : flown.over
                ? text.jobShallow
                : text.jobMissed}
        </h2>
        <p className="mt-1 text-muted">
          {empty
            ? `${text.ranOut} ${words}`
            : mayCorrect
              ? text.jobMissedWhy(words, metresPerSecond(left))
              : words}{' '}
          {!score && flown.over && outcome.verdict !== 'falls' && text.jobShallowWhy}
          {score && weakest && score.total < 95 && advice(weakest, goal, outcome)}
        </p>
      </div>
      {!score && promised && (
        <table className="text-left text-sm">
          <thead>
            <tr className="text-xs text-muted">
              <th>
                <span className="sr-only">{text.label}</span>
              </th>
              {[text.goal, text.planned, text.flown].map((title) => (
                <th key={title} className="pl-6 font-normal">
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(['highest', 'lowest'] as const).map((end) => (
              <tr key={end}>
                <th className="font-normal text-muted">{text[end]}</th>
                <td className="pl-6 font-mono tabular-nums">{rangeWords(goal[end])}</td>
                <td className="pl-6 font-mono text-plan tabular-nums">{km(promised[end])}</td>
                <td
                  className={`pl-6 font-mono tabular-nums ${outcome.misses.some((miss) => miss.end === end) ? 'text-danger' : ''}`}
                >
                  {km(outcome[end])}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {score && (
        <dl className="flex items-end gap-6 text-sm">
          {MARKS.map((mark) => (
            <div key={mark}>
              <dt className="text-xs text-muted">{text.marks[mark]}</dt>
              <dd className="font-mono tabular-nums">
                {text.outOf(score[mark], FULL_MARKS[mark])}
              </dd>
            </div>
          ))}
          <div>
            <dt className="text-xs text-muted">{text.score}</dt>
            <dd className="font-mono text-3xl leading-none tabular-nums" data-testid="score">
              {score.total}
            </dd>
          </div>
        </dl>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {score && (
          <p className="w-full text-sm" data-testid="gained">
            {gained > 0 ? text.points(gained) : text.pointsNone}
          </p>
        )}
        {score ? (
          <>
            <SideButton onClick={flyAgain}>{text.again}</SideButton>
            <MainButton onClick={goToHeadquarters}>{text.headquarters}</MainButton>
          </>
        ) : (
          <>
            <SideButton onClick={goToHeadquarters}>{text.headquarters}</SideButton>
            <SideButton onClick={accept}>{text.redesign}</SideButton>
            {mayCorrect ? (
              <>
                <SideButton onClick={flyAgain}>{text.again}</SideButton>
                <MainButton onClick={correct}>{text.correct}</MainButton>
              </>
            ) : (
              <MainButton onClick={flyAgain}>{text.again}</MainButton>
            )}
          </>
        )}
      </div>
    </section>
  );
}

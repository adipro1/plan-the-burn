import { useEffect, useRef } from 'react';
import type { Goal } from '../data/missions.ts';
import { FULL_MARKS } from '../game/score.ts';
import { rocketDeltaV } from '../sim/burn.ts';
import { useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { en } from '../text/en.ts';
import { MainButton, SideButton } from './MainButton.tsx';
import { km, metresPerSecond } from './format.ts';
import { outcomeWords } from './words.ts';

// What the player can do never changes, so nothing has to watch it.
const { correct } = useFlight.getState();
const { flyAgain, goToHeadquarters, accept } = useGame.getState();

const MARKS = ['accuracy', 'propellant', 'budget', 'tries'] as const;

/** What would raise the score the most. A craft that burned up cannot be corrected. */
function advice(mark: (typeof MARKS)[number], goal: Goal): string {
  const { most } = en.result;
  if (mark === 'accuracy' && goal.lowest.from === -Infinity)
    return most.depth(km(goal.lowest.best));
  return most[mark];
}

/** After every flight for a client: what happened, what it was worth, and what to do next. */
export function JobResult() {
  const outcome = useFlight((s) => s.flownOutcome);
  const flown = useFlight((s) => s.flown);
  const score = useFlight((s) => s.score);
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
          {score ? text.jobGood : outcome.verdict === 'falls' ? text.jobFalls : text.jobMissed}
        </h2>
        <p className="mt-1 text-muted">
          {empty
            ? `${text.ranOut} ${words}`
            : mayCorrect
              ? text.jobMissedWhy(words, metresPerSecond(left))
              : words}{' '}
          {score && weakest && score.total < 95 && advice(weakest, goal)}
        </p>
      </div>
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

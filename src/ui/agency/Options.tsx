import { useState } from 'react';
import { nextStep, type Step } from '../../game/company/guide.ts';
import type { Company } from '../../game/company/state.ts';
import { optionsText as text } from '../../text/options.ts';
import { Icon } from './Icon.tsx';
import { actionOf, SCREENS } from './parts.tsx';
import './options.css';

const wouldDo = (step: Step): string =>
  (step.kind === 'build' && text.building[step.building]) || (text.would[step.kind] ?? '');

/** Two or three good things to do. Toni only says which one is best when the player asks. */
export function Options({ company, options }: { company: Company; options: readonly Step[] }) {
  const [asked, setAsked] = useState(false);
  const best = nextStep(company);
  return (
    <>
      <ul className="options">
        {options.map((step) => {
          const screen = SCREENS[step.kind];
          return (
            <li key={step.kind}>
              <button
                type="button"
                className="side-button"
                data-best={asked && step.kind === best.kind ? '' : undefined}
                onClick={actionOf(step, company)?.go}
              >
                {screen && <Icon name={screen} />}
                {text.names[step.kind]}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="options-answer" aria-live="polite">
        {asked ? (
          <p>“{wouldDo(best)}”</p>
        ) : (
          <button type="button" onClick={() => setAsked(true)}>
            {text.ask}
          </button>
        )}
      </div>
    </>
  );
}

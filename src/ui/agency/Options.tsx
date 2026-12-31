import { useState } from 'react';
import { nextStep, type Step } from '../../game/company/guide.ts';
import { marsLead } from '../../game/company/options.ts';
import { startResearch } from '../../game/company/research.ts';
import type { Company } from '../../game/company/state.ts';
import { doIt } from '../../state/agencyStore.ts';
import { technologyText } from '../../text/agency.ts';
import { optionsText as text } from '../../text/options.ts';
import { MainButton } from '../MainButton.tsx';
import { play } from './effects.ts';
import { Icon } from './Icon.tsx';
import { actionOf, SCREENS } from './parts.tsx';
import './options.css';

const wouldDo = (step: Step): string =>
  (step.kind === 'build' && text.building[step.building]) || (text.would[step.kind] ?? '');

/** Two or three good things to do. Toni only says which one is best when the player asks. */
export function Options({ company, options }: { company: Company; options: readonly Step[] }) {
  const [asked, setAsked] = useState(false);
  const best = nextStep(company);
  // Without this idea nothing of the chapter can begin, so nobody has to ask for it.
  const lead = marsLead(company);
  const rest = lead ? options.filter(({ kind }) => kind !== lead.kind) : options;
  return (
    <>
      {lead && <Lead step={lead} company={company} />}
      <ul className="options">
        {rest.map((step) => {
          const screen = SCREENS[step.kind];
          return (
            <li key={step.kind}>
              <button
                type="button"
                className="side-button"
                data-best={asked && !lead && step.kind === best.kind ? '' : undefined}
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
          <p>“{lead ? text.mars.would : wouldDo(best)}”</p>
        ) : (
          <button type="button" onClick={() => setAsked(true)}>
            {text.ask}
          </button>
        )}
      </div>
    </>
  );
}

/** What Mars needs from the lab. One click starts it, or leads to the people who are missing. */
function Lead({ step, company }: { step: Step; company: Company }) {
  const idea = 'idea' in step ? step.idea : undefined;
  const hires = step.kind === 'hire-scientists';
  const go = () => {
    if (hires || idea === undefined) actionOf(step, company)?.go();
    else if (doIt(startResearch(idea))) play('confirm');
  };
  return (
    <div className="options-lead">
      <MainButton onClick={go}>
        <Icon name="research" />
        <span>
          {hires ? text.mars.hire : text.mars.name}
          {idea !== undefined && <small>{technologyText(idea).name}</small>}
        </span>
      </MainButton>
    </div>
  );
}

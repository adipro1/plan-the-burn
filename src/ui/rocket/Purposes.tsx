import { useState } from 'react';
import {
  craftJob,
  craftOfJob,
  craftsToCarry,
  rocketJobs,
  taskOf,
} from '../../game/company/rocket/agency.ts';
import { ROCKET_JOBS } from '../../data/company/rockets.ts';
import type { Company } from '../../game/company/state.ts';
import { rocketText as text } from '../../text/rocket.ts';
import { craftName } from '../agency/names.ts';
import { kg, km, million } from '../format.ts';

/** With more flights than this only the chosen one shows, and the others are behind a button. */
const MOST_AT_ONCE = 3;

/** Everything that this rocket could be for: jobs, the player's own satellites, or just a try. */
export const purposesOf = (company: Company): (string | null)[] => [
  ...rocketJobs(company),
  ...craftsToCarry(company).map(({ id }) => craftJob(id)),
  null,
];

function wordsOf(company: Company, job: string | null): { name: string; about: string } {
  if (job === null) return text.test;
  const craft = company.crafts.find(({ id }) => id === craftOfJob(job));
  if (craft) return { name: craftName(company, craft), about: text.own };
  const words = text.jobs[job];
  return {
    name: words?.name ?? job,
    about: words?.about(km(ROCKET_JOBS[job]?.height ?? 0)) ?? '',
  };
}

export function Purposes({
  company,
  job,
  onChoose,
}: {
  company: Company;
  job: string | null;
  onChoose: (job: string | null) => void;
}) {
  const all = purposesOf(company);
  const [open, setOpen] = useState(false);
  if (all.length === 1)
    return (
      <p className="rk-only">
        <b>{text.test.name}</b>
        <span>{text.test.about}</span>
      </p>
    );
  const folded = all.length > MOST_AT_ONCE;
  const shown = folded && !open ? [job] : all;
  return (
    <fieldset className="rk-purpose" data-open={(folded && open) || undefined}>
      <legend>{text.purpose}</legend>
      <div>
        {shown.map((key) => {
          const { name, about } = wordsOf(company, key);
          const { pay, payload } = taskOf(company, key);
          return (
            <label key={key ?? 'test'}>
              <input
                type="radio"
                name="purpose"
                checked={job === key}
                onChange={() => onChoose(key)}
                onClick={() => setOpen(false)}
              />
              <span>
                <b>{name}</b>
                <small>{craftOfJob(key) === null ? about : `${about}, ${kg(payload)}`}</small>
              </span>
              {pay > 0 && <em>{million(pay)}</em>}
            </label>
          );
        })}
      </div>
      {folded && !open && (
        <button type="button" className="rk-quiet" onClick={() => setOpen(true)}>
          {text.others}
        </button>
      )}
    </fieldset>
  );
}

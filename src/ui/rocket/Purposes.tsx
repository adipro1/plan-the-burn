import { useState } from 'react';
import { ROCKET_JOBS, SHARED_RIDE } from '../../data/company/rockets.ts';
import { SEATS, SHARED_PAY } from '../../data/company/seats.ts';
import { craftOfJob, taskOf } from '../../game/company/rocket/agency.ts';
import { rocketOffers } from '../../game/company/rocket/workshop.ts';
import type { Company } from '../../game/company/state.ts';
import { technologyText } from '../../text/agency.ts';
import { rocketText as text } from '../../text/rocket.ts';
import { craftName } from '../agency/names.ts';
import { kg, km, million } from '../format.ts';
import { JobPicture } from './JobPicture.tsx';

/** With more flights than this only the chosen one shows, and the others are behind a button. */
const MOST_AT_ONCE = 2;

function wordsOf(company: Company, job: string | null): { name: string; about: string } {
  if (job === null) return text.test;
  const craft = company.crafts.find(({ id }) => id === craftOfJob(job));
  if (craft) return { name: craftName(company, craft), about: text.own };
  if (job === SHARED_RIDE)
    return {
      name: text.jobs[job]?.name ?? job,
      about: text.strangers(SEATS.most, million(SHARED_PAY)),
    };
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
  const { great, more, later, next } = rocketOffers(company);
  const all = [...(great === null ? [] : [great]), ...more, null, ...later];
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
                onClick={() => setOpen(folded && !open)}
              />
              <JobPicture job={key ?? 'test'} small />
              <span>
                <b>{name}</b>
                {/* The list only has room for the weight. */}
                <small>{open && key !== null && key !== SHARED_RIDE ? kg(payload) : about}</small>
              </span>
              {pay > 0 && <em>{million(pay)}</em>}
            </label>
          );
        })}
        {open && next?.after === null && (
          <p className="rk-later">
            <JobPicture job={next.job} small />
            <span>
              <b>{wordsOf(company, next.job).name}</b>
              <small>
                {text.board.needs(
                  next.missing.map((one) => technologyText(one).name.toLowerCase()).join(', '),
                )}
              </small>
            </span>
          </p>
        )}
      </div>
      {folded && !open && (
        <button type="button" className="rk-quiet" onClick={() => setOpen(true)}>
          {text.others}
        </button>
      )}
    </fieldset>
  );
}

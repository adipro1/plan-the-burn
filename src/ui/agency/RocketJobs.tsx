import { useState } from 'react';
import { ROCKET_GOALS, ROCKET_JOBS, SHARED_RIDE } from '../../data/company/rockets.ts';
import { ESCAPE_TEST } from '../../data/company/capsules.ts';
import { SEATS, SHARED_PAY } from '../../data/company/seats.ts';
import { nextStep } from '../../game/company/guide.ts';
import { craftOfJob, jobDone, taskOf } from '../../game/company/rocket/agency.ts';
import { escapeFor } from '../../game/company/moonway.ts';
import { escapeClosed } from '../../game/company/rocket/capsule.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import { rocketOffers } from '../../game/company/rocket/workshop.ts';
import type { Company } from '../../game/company/state.ts';
import { open } from '../../state/agencyStore.ts';
import { tryEscapeOwn } from '../../state/ownFlight.ts';
import { technologyText } from '../../text/agency.ts';
import { chapterThreeText } from '../../text/chapter-three.ts';
import { rocketJobText } from '../../text/offers.ts';
import { rocketText } from '../../text/rocket.ts';
import { MainButton } from '../MainButton.tsx';
import { kg, million } from '../format.ts';
import { JobPicture } from '../rocket/JobPicture.tsx';
import { Knocking } from './Knocking.tsx';
import { craftName } from './names.ts';
import { toRocketWorkshop } from './rocketSteps.ts';
import { Heading, Small, useCompany } from './parts.tsx';
import './rocketJobs.css';

const text = rocketText.board;

/** What a flight is called, who wants it, and why. */
function wordsOf(company: Company, job: string) {
  const craft = company.crafts.find(({ id }) => id === craftOfJob(job));
  if (craft) return { name: craftName(company, craft), client: rocketText.own, text: '' };
  const { name = job, about } = rocketText.jobs[job] ?? {};
  return rocketJobText(job) ?? { name, client: '', text: about?.('100 km') ?? '' };
}

/** What stands under the nose, and where it goes. */
function loadOf(company: Company, job: string): string {
  const { goal, payload, height } = taskOf(company, job);
  const where =
    ROCKET_GOALS[goal].kind === 'orbit' ? rocketText.where[goal] : `${String(height)} km up`;
  if (job === SHARED_RIDE) return `${where ?? ''}, ${text.places(SEATS.most)}`;
  return [rocketText.cargo[job], kg(payload), where].filter(Boolean).join(', ');
}

/** Whether somebody asks for the same once more, for less than the first time. */
const paysLess = (company: Company, job: string): boolean =>
  job !== SHARED_RIDE &&
  jobDone(company, job) &&
  taskOf(company, job).pay < (ROCKET_JOBS[job]?.pay ?? 0);

function Pays({ company, job }: { company: Company; job: string }) {
  const { pay } = taskOf(company, job);
  if (job === SHARED_RIDE) return <em>{text.seats(million(SHARED_PAY))}</em>;
  return pay > 0 ? <em>{million(pay)}</em> : null;
}

/**
 * Clients who want to fly on the player's own rocket. Nothing has to be signed: whoever flies is
 * paid. Only one of them is the talk of the town, and the rest waits in a short list.
 */
export function RocketJobs() {
  const company = useCompany();
  const [all, setAll] = useState(false);
  const { great, more, later, next } = rocketOffers(company);
  const { rocket, jobs: done } = hangarOf(company);
  const making = rocket?.job ?? null;
  if (great === null && more.length === 0 && later.length === 0 && next === null) return null;
  const best = nextStep(company).kind === 'rocket';
  const take = (job: string) => () => toRocketWorkshop(company, job);
  const rows = more.filter((job) => job !== making);
  return (
    <section className="rj" aria-label={text.heading}>
      <Heading>{text.heading}</Heading>
      {making !== null && (
        <div className="rj-making">
          <div className="rj-row">
            <JobPicture job={making} small />
            <div>
              <b>{wordsOf(company, making).name}</b>
              <p>{text.making}</p>
            </div>
          </div>
          <Knocking company={company} />
        </div>
      )}
      {great !== null && great !== making && (
        <article className="rj-great" data-waits={rocket !== null || undefined}>
          <JobPicture job={great} />
          <div>
            <h3 className="title">
              {wordsOf(company, great).name}
              <Pays company={company} job={great} />
            </h3>
            <p>{wordsOf(company, great).text}</p>
            <footer>
              <small>
                {wordsOf(company, great).client && <b>{wordsOf(company, great).client}</b>}
                {loadOf(company, great)}
                {paysLess(company, great) && <span>{text.again}</span>}
                {(ROCKET_JOBS[great]?.flights ?? 1) > 1 && (
                  <span>
                    {text.piece((done[great] ?? 0) + 1, ROCKET_JOBS[great]?.flights ?? 1)}
                  </span>
                )}
              </small>
              {rocket === null &&
                (best ? (
                  <MainButton onClick={take(great)}>{text.build}</MainButton>
                ) : (
                  <Small onClick={take(great)}>{text.build}</Small>
                ))}
            </footer>
          </div>
        </article>
      )}
      {rocket === null ? (
        <>
          <ul>
            {[...rows, ...(all ? later : [])].map((job) => (
              <li key={job}>
                <button type="button" className="rj-row" onClick={take(job)}>
                  <JobPicture job={job} small />
                  <span>
                    <b>{wordsOf(company, job).name}</b>
                    <small>
                      {loadOf(company, job)}
                      {paysLess(company, job) && <span className="block">{text.again}</span>}
                    </small>
                  </span>
                  <Pays company={company} job={job} />
                </button>
              </li>
            ))}
          </ul>
          {later.length > 0 && (
            <button type="button" className="rj-again" onClick={() => setAll(!all)}>
              {all ? text.fold : `${rocketText.others} (${String(later.length)})`}
            </button>
          )}
        </>
      ) : (
        <p className="rj-busy">{text.busy}</p>
      )}
      <EscapeRow company={company} />
      {next && rocket === null && <Next company={company} {...next} />}
    </section>
  );
}

/** The insurance wants to see the escape rocket work, once for each capsule. It needs no rocket. */
function EscapeRow({ company }: { company: Company }) {
  const job = escapeFor(company);
  if (job === null) return null;
  const { key, cost, pay } = ESCAPE_TEST;
  const { name = '' } = chapterThreeText.jobs[key] ?? {};
  return (
    <button
      type="button"
      className="rj-row"
      disabled={escapeClosed(company) !== null}
      onClick={() => void tryEscapeOwn(job)}
    >
      <JobPicture job={key} small />
      <span>
        <b>{name}</b>
        <small>{chapterThreeText.escapeJob.costs(million(cost))}</small>
      </span>
      <em>{million(pay)}</em>
    </button>
  );
}

/** What comes after that, and the one thing that it waits for. */
function Next({
  company,
  job,
  missing,
  after,
}: NonNullable<ReturnType<typeof rocketOffers>['next']> & { company: Company }) {
  return (
    <div className="rj-row rj-next">
      <JobPicture job={job} small />
      <span>
        <b>{wordsOf(company, job).name}</b>
        <small>
          {after === null
            ? text.needs(missing.map((one) => technologyText(one).name.toLowerCase()).join(', '))
            : text.after(wordsOf(company, after).name)}
        </small>
      </span>
      {after === null && <Small onClick={() => open('research')}>{text.lab}</Small>}
    </div>
  );
}

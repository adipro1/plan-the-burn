import { useState } from 'react';
import { findMission } from '../../data/company/missions.ts';
import {
  cannotHandBack,
  damages,
  handBack,
  MOST_CONTRACTS,
  openOffers,
  ordinaryContracts,
  payBack,
  payOf,
  progress,
  sign,
  stakeOf,
} from '../../game/company/contracts.ts';
import { areasOf, MILESTONE, nextStep, openJobs } from '../../game/company/guide.ts';
import { knows } from '../../game/company/research.ts';
import type { Contract } from '../../game/company/state.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { agencyText, clientName, missionText, technologyText } from '../../text/agency.ts';
import { betCatch, jobsText, lateText } from '../../text/crew.ts';
import { million, pay } from '../format.ts';
import { playText } from '../../text/play.ts';
import { wallText } from '../../text/jobs.ts';
import { wishesOf } from '../workshop/Wishes.tsx';
import { MainButton } from '../MainButton.tsx';
import { jobName } from './names.ts';
import { Patch } from './Patch.tsx';
import { RocketJobs } from './RocketJobs.tsx';
import { Heading, Row, Sheet, Small, useCompany } from './parts.tsx';

const text = agencyText.jobs;
const words = playText.goal;

export function JobsSheet() {
  const company = useCompany();
  const offers = openOffers(company);
  const signed = company.contracts.filter((contract) => contract.stage === 'signed');
  const missing = (contract: Contract) =>
    findMission(contract.mission).technologies.filter((one) => !knows(company, one));
  const bets = offers.filter(({ mission }) => findMission(mission).type === 'bet');
  const possible = offers.filter(
    (contract) =>
      missing(contract).length === 0 && !bets.includes(contract) && contract.mission !== MILESTONE,
  );
  const busy = ordinaryContracts(company);
  const full = busy >= MOST_CONTRACTS;
  const goal = offers.find(({ mission }) => mission === MILESTONE);
  const later = offers.filter((one) => missing(one).length > 0 && one !== goal);
  const waiting = openJobs(company);
  // Only the most urgent one is made of gold.
  const rockets = nextStep(company).kind === 'rocket';
  const urgent = rockets
    ? undefined
    : waiting.toSorted((x, y) => (x.deadline ?? Infinity) - (y.deadline ?? Infinity))[0];
  // A job that is taken while the list is open gets its patch sewn on.
  const [known] = useState(() => signed.map(({ id }) => id));
  const stake = stakeOf(company);
  return (
    <Sheet icon="jobs" title={agencyText.screens.jobs}>
      {goal && <Goal contract={goal} missing={missing(goal).length} />}
      <RocketJobs />
      {signed.length > 0 && (
        <>
          <Heading>{jobsText.signed(busy, MOST_CONTRACTS)}</Heading>
          <ul>
            {signed.map((contract) => {
              const { done, needed } = progress(company, findMission(contract.mission));
              const left = (contract.deadline ?? company.day) - company.day;
              return (
                <Row key={contract.id} fresh={!known.includes(contract.id)}>
                  <div className="flex items-center gap-4">
                    <Patch mission={contract.mission} />
                    <div className="min-w-0 flex-1">
                      <p className="text-lg font-medium">{jobName(contract)}</p>
                      <p className={left < 0 ? 'text-danger' : 'text-muted'}>{text.left(left)}</p>
                      {needed > 1 && (
                        <p className="text-sm text-muted">{text.progress(done, needed)}</p>
                      )}
                      {contract.mission === MILESTONE && (
                        <p className="text-sm text-muted">{jobsText.extra}</p>
                      )}
                    </div>
                    {contract === urgent ? (
                      <MainButton onClick={() => open('craft', { designing: contract.id })}>
                        {text.design}
                      </MainButton>
                    ) : waiting.includes(contract) ? (
                      <Small onClick={() => open('craft', { designing: contract.id })}>
                        {text.design}
                      </Small>
                    ) : (
                      <Progress contract={contract} />
                    )}
                  </div>
                  {left < 0 && cannotHandBack(company, contract) === null && (
                    <HandBack contract={contract} />
                  )}
                </Row>
              );
            })}
          </ul>
        </>
      )}
      {bets.map((contract) => (
        <Bet key={contract.id} contract={contract} full={full} />
      ))}
      <Heading>{text.offers}</Heading>
      {stake > 0 && <p className="mb-3">{wallText.stakes(stake)}</p>}
      {full && <p className="mb-2 text-danger">{jobsText.full}</p>}
      {possible.length === 0 && <p>{text.none}</p>}
      <ul>
        {possible.map((contract) => (
          <Offer key={contract.id} contract={contract} full={full} />
        ))}
      </ul>
      {later.length > 0 && (
        <>
          <Heading>{text.later}</Heading>
          <ul>
            {later.map((contract) => (
              <Row key={contract.id}>
                <div className="flex gap-4">
                  <Patch mission={contract.mission} />
                  <div className="flex-1">
                    <p className="flex justify-between gap-4 text-lg font-medium">
                      <span>{missionText(contract.mission).name}</span>
                      <span className="text-foil">{million(contract.pay)}</span>
                    </p>
                    <p className="text-sm text-muted">
                      {text.missing(
                        missing(contract)
                          .map((one) => technologyText(one).name.toLowerCase())
                          .join(', '),
                      )}
                    </p>
                  </div>
                </div>
              </Row>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}

/** What the whole chapter is about lies on top of everything, in one line. */
function Goal({ contract, missing }: { contract: Contract; missing: number }) {
  const { technologies } = findMission(contract.mission);
  const known = technologies.length - missing;
  const lab = areasOf(useCompany()).includes('research');
  return (
    <section className="goal" aria-label={words.name}>
      <Patch mission={contract.mission} size={58} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-sky">{words.name}</p>
        <h2 className="flex justify-between gap-3 text-base font-semibold">
          {missionText(contract.mission).name}
          <span className="text-foil">{million(contract.pay)}</span>
        </h2>
        <p className="goal-steps">
          {technologies.map((one, i) => (
            <i key={one} data-done={i < known || undefined} />
          ))}
          <span>{words.ideas(known, technologies.length)}</span>
        </p>
      </div>
      {missing === 0 ? (
        <Small onClick={() => doIt(sign(contract.id))}>{text.sign}</Small>
      ) : lab ? (
        <Small onClick={() => open('research')} label={words.lab}>
          {agencyText.screens.research}
        </Small>
      ) : null}
    </section>
  );
}

/** How far the satellite for a job has come. A finished one waits for the player. */
function Progress({ contract }: { contract: Contract }) {
  const { crafts } = useCompany();
  const all = crafts.filter((one) => one.contract === contract.id && one.stage !== 'gone');
  const ready = all.find(({ stage }) => stage === 'ready');
  if (ready)
    return <MainButton onClick={() => open('craft', { bench: ready.id })}>{text.look}</MainButton>;
  const flies = all.every(({ stage }) => stage === 'waiting' || stage === 'flying');
  return <p className="text-muted">{flies ? text.onRocket : text.working}</p>;
}

/** What the client wants to be different this time, in their own words. */
function Wishes({ contract }: { contract: Contract }) {
  return wishesOf(contract).map((line) => (
    <p key={line} className="wish-said mt-2">
      “{line}”
    </p>
  ));
}

/** Somebody with too much money. The catch is said as loudly as the pay. */
function Bet({ contract, full }: { contract: Contract; full: boolean }) {
  const company = useCompany();
  const { name, text: about } = missionText(contract.mission);
  const { penalty } = findMission(contract.mission);
  return (
    <section className="bet mt-5" aria-label={name}>
      <div className="bet-top">
        <Patch mission={contract.mission} size={100} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-sky">{clientName(contract.client)}</p>
          <h2 className="title text-lg">{name}</h2>
          <p className="mt-1 text-sm">{about}</p>
          <Wishes contract={contract} />
        </div>
      </div>
      <div className="bet-catch flex items-end justify-between gap-3">
        <div>
          <p className="bet-pay">{million(contract.pay)}</p>
          <p className="mt-2 font-medium">{betCatch(contract.mission)}</p>
          <p className="text-sm text-muted">
            {text.days(contract.days)}. {jobsText.crazySigned}.
          </p>
          {penalty && (
            <p className="text-sm text-muted">
              {jobsText.penalty(million(damages(company, penalty.money)))}
            </p>
          )}
        </div>
        <Small disabled={full} onClick={() => doIt(sign(contract.id))}>
          {text.sign}
        </Small>
      </div>
    </section>
  );
}

/** Whoever is late can still give a job away. */
function HandBack({ contract }: { contract: Contract }) {
  const company = useCompany();
  const [asking, setAsking] = useState(false);
  return (
    <div className="mt-3 flex items-center gap-3">
      <Small onClick={() => (asking ? doIt(handBack(contract.id)) : setAsking(true))}>
        {asking ? lateText.sure : lateText.handBack}
      </Small>
      {asking && (
        <p className="text-sm text-muted">{lateText.back(million(payBack(company, contract)))}</p>
      )}
    </div>
  );
}

function Offer({ contract, full }: { contract: Contract; full: boolean }) {
  const company = useCompany();
  const mission = findMission(contract.mission);
  const { name, text: about } = missionText(contract.mission);
  return (
    <Row>
      <div className="flex gap-4">
        <Patch mission={contract.mission} />
        <div className="min-w-0 flex-1">
          <p className="flex justify-between gap-3 text-lg font-medium">
            <span>{name}</span>
            <span className="text-xl text-foil">{million(contract.pay)}</span>
          </p>
          <p className="text-sm text-muted">{clientName(contract.client)}</p>
          <p className="mt-1">{about}</p>
          <Wishes contract={contract} />
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-4">
        <p className="text-sm text-muted">
          {(mission.flights > 1 ? text.each : text.pay)(
            million(payOf(contract).now),
            million(payOf(contract).later),
          )}
          <span className="block">{text.days(contract.days)}</span>
          {contract.penalty !== undefined && (
            <span className="block text-danger">
              {jobsText.penalty(million(damages(company, contract.penalty)))}
            </span>
          )}
        </p>
        <Small disabled={full} onClick={() => doIt(sign(contract.id))}>
          {text.sign}
        </Small>
      </div>
      {mission.ownIncome !== null && <p>{text.keeps(pay(mission.ownIncome))}</p>}
    </Row>
  );
}

import {
  canExtend,
  cannotHandBack,
  extend,
  handBack,
  LATER,
  payBack,
} from '../../game/company/contracts.ts';
import { findMission } from '../../data/company/missions.ts';
import type { Contract, Notice } from '../../game/company/state.ts';
import { closeAlert, doIt, goOn } from '../../state/agencyStore.ts';
import { clientName } from '../../text/agency.ts';
import { lateText as text } from '../../text/crew.ts';
import { shortText } from '../../text/money.ts';
import { jobName } from '../agency/names.ts';
import { Patch } from '../agency/Patch.tsx';
import { useCompany } from '../agency/parts.tsx';
import { MainButton, SideButton } from '../MainButton.tsx';
import { million } from '../format.ts';

/** Jobs whose client waits for pictures. */
const PICTURES = /photo|camera/;

/** The job that a missed deadline is about, as long as the client can still be asked. */
export function useLateJob(notice: Notice | null): Contract | null {
  const { contracts } = useCompany();
  const company = useCompany();
  if (notice?.kind !== 'deadline-missed') return null;
  const job = contracts.find(({ id }) => id === notice.values['contract']);
  return job && canExtend(company, job) ? job : null;
}

/** A deadline has passed. The client asks once: a later date for less money, or somebody else. */
export function LateCard({ job, notice }: { job: Contract; notice: Notice }) {
  const company = useCompany();
  const rest = (job.pay - job.paid) * (1 - LATER.less);
  const close = () => {
    closeAlert(notice);
    goOn();
  };
  const answer = (done: boolean) => done && close();
  return (
    <dialog
      open
      aria-label={text.title(clientName(job.client))}
      className="guide land-sheet pops m-0 flex items-start gap-5 p-6 text-text"
    >
      <Patch mission={job.mission} size={92} />
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl">{text.title(clientName(job.client))}</h1>
        <p className="mt-1">{text.text(jobName(job), PICTURES.test(job.mission))}</p>
        <div className="late-answers">
          <div>
            <MainButton onClick={() => answer(doIt(extend(job.id)))}>
              {text.later(LATER.days)}
            </MainButton>
            <p className="mt-3 text-sm text-muted">{text.less(million(rest))}</p>
          </div>
          {cannotHandBack(company, job) === null ? (
            <div>
              <SideButton onClick={() => answer(doIt(handBack(job.id)))}>{text.giveUp}</SideButton>
              <p className="mt-3 text-sm text-muted">{text.back(million(payBack(company, job)))}</p>
            </div>
          ) : (
            <div>
              <SideButton onClick={close}>{shortText.late}</SideButton>
              <p className="mt-3 text-sm text-muted">
                {findMission(job.mission).type === 'rescue'
                  ? shortText.lateSoon
                  : shortText.lateCosts}
              </p>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}

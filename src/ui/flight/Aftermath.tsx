import { useState } from 'react';
import { openCase } from '../../game/company/flightPlan.ts';
import { findMission } from '../../data/company/missions.ts';
import type { Company, FlightReport } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { doIt, useAgency } from '../../state/agencyStore.ts';
import { snapshots, useLand } from '../../state/landStore.ts';
import type { NewsKind } from '../../text/flight.ts';
import { solveCase } from '../../game/company/flightPlan.ts';
import { useCompany } from '../agency/parts.tsx';
import { Hunt } from './Hunt.tsx';
import { Outcome } from './Outcome.tsx';
import { Paper } from './Paper.tsx';

type Page = 'paper' | 'hunt' | 'result';

/** Jobs that are worth a story because of what flies along. */
const CARGO = /^small-(load|experiment)/;

/** The story that the newspaper makes of a flight, or null if it was an ordinary one. */
export function newsOf(company: Company, report: FlightReport): NewsKind | null {
  if (report.outcome === 'lost')
    return ['fireball', 'breakup', 'burst'].includes(report.ending ?? '') ? 'lost' : 'quiet';
  if (report.outcome === 'success' && company.reports.length === 1) return 'first';
  if (report.saved) return 'saved';
  const mission = missionOf(company, report);
  const earlier = company.reports.filter(
    (one) => one !== report && CARGO.test(missionOf(company, one)),
  );
  return CARGO.test(mission) && earlier.length === 0 ? 'cargo' : null;
}

export const missionOf = (company: Company, { craft }: FlightReport): string => {
  const contract = company.crafts.find((one) => one.id === craft)?.contract;
  return company.contracts.find((one) => one.id === contract)?.mission ?? '';
};

/** How long people on the land go on cheering or staring after a flight, ms. */
const TALK_OF_THE_TOWN = 40_000;

/** Everything after a flight, one page after another. */
export function Aftermath({
  report: first,
  stage,
  flown,
}: {
  report: FlightReport;
  stage: LandStage;
  /** The player has watched it, so there are pictures of it. */
  flown: boolean;
}) {
  const company = useCompany();
  // The report changes when the cause is found.
  const report = company.reports.find((one) => one.craft === first.craft) ?? first;
  const [pages, setPages] = useState((): readonly Page[] => {
    const news = newsOf(company, first) !== null;
    const paper: Page[] = news && (flown || first.outcome === 'lost') ? ['paper'] : [];
    if (first.outcome !== 'lost') return ['result', ...paper];
    return [...paper, ...(openCase(company, first.craft) ? (['hunt'] as const) : []), 'result'];
  });
  const [leave, setLeave] = useState<{ go: () => void } | null>(null);

  const next = (then: (() => void) | null = leave?.go ?? null) => {
    const rest = pages.slice(1);
    if (rest.length > 0) {
      setLeave(then ? { go: then } : null);
      return setPages(rest);
    }
    useAgency.setState({ result: null });
    if (!flown)
      useLand.setState({ flightMood: report.outcome === 'lost' ? 'shocked' : 'cheering' });
    setTimeout(() => {
      if (useLand.getState().mode === 'land') useLand.setState({ flightMood: null });
    }, TALK_OF_THE_TOWN);
    if (flown) stage.home(then ?? undefined);
    else then?.();
    return undefined;
  };

  const mission = missionOf(company, report);
  switch (pages[0]) {
    case 'paper': {
      const kind = newsOf(company, first) ?? 'first';
      const turn = company.reports.filter(
        (one) => one.outcome === report.outcome && one.saved === report.saved,
      ).length;
      const photo = flown
        ? kind === 'lost'
          ? (snapshots.loss ?? snapshots.start)
          : kind === 'quiet'
            ? (snapshots.end ?? snapshots.start)
            : (snapshots.start ?? snapshots.end)
        : undefined;
      return (
        <Paper
          kind={kind}
          turn={turn - 1}
          name={company.name}
          mission={mission}
          day={report.day}
          photo={photo}
          onClose={() => next()}
        />
      );
    }
    case 'hunt':
      return (
        <Hunt
          report={report}
          stage={stage}
          photo={flown ? (snapshots.loss ?? snapshots.end) : undefined}
          onGuess={(suspect) => doIt(solveCase(report.craft, suspect))}
          onClose={() => next()}
        />
      );
    default:
      return (
        <Outcome
          report={report}
          mission={findMission(mission || 'university-radio')}
          stage={stage}
          flown={flown}
          onClose={next}
        />
      );
  }
}

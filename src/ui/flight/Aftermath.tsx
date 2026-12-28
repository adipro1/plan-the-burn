import { useState } from 'react';
import { openCase } from '../../game/company/flightPlan.ts';
import { goalOfFlight } from '../../game/company/journey.ts';
import { findMission } from '../../data/company/missions.ts';
import type { FlightReport } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { doIt, useAgency } from '../../state/agencyStore.ts';
import { snapshots } from '../../state/landStore.ts';
import { flightText, satelliteName } from '../../text/flight.ts';
import { missionOfReport } from '../../game/company/records.ts';
import { issueOf, newsOf } from './news.ts';
import { Photo, usePhoto } from './Photo.tsx';
import { photoOf } from './photos.ts';
import { solveCase } from '../../game/company/flightPlan.ts';
import { useCompany } from '../agency/parts.tsx';
import { Hunt } from './Hunt.tsx';
import { Outcome } from './Outcome.tsx';
import { Paper } from './Paper.tsx';

type Page = 'photo' | 'paper' | 'hunt' | 'result';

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
  const [order] = useState(() => photoOf(company, first));
  const shot = usePhoto(stage, first, order);
  const [pages, setPages] = useState((): readonly Page[] => {
    const news = newsOf(company, first);
    const paper: Page[] =
      news && (flown || first.outcome === 'lost' || news === 'photo') ? ['paper'] : [];
    // The patch of a goal flies from the result to the land, so nothing comes between them.
    if (goalOfFlight(company, first)) return [...paper, 'result'];
    // First the punchline, then what it was worth, then what everybody says about it.
    if (first.outcome !== 'lost')
      return [...(order ? (['photo'] as const) : []), 'result', ...paper];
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
    if (flown) stage.home(then ?? undefined);
    else then?.();
    return undefined;
  };

  const mission = missionOfReport(company, report);
  switch (pages[0]) {
    case 'photo':
      return (
        <Photo
          picture={shot}
          report={report}
          mission={mission}
          altitude={order?.altitude ?? 500}
          onClose={() => next()}
        />
      );
    case 'paper': {
      const kind = newsOf(company, first) ?? 'first';
      const { issue, turn } = issueOf(company, first);
      const { photo: by } = flightText.paper;
      const { start, loss, end } = snapshots;
      const high = !['fireball', 'breakup'].includes(report.ending ?? '');
      const [photo, whose] =
        kind === 'photo' && shot
          ? [shot, by.orbit(satelliteName(mission), company.name)]
          : !flown
            ? [undefined, '']
            : report.outcome === 'lost'
              ? high
                ? [loss ?? end ?? start, loss || end ? by.space(company.name) : by.beach]
                : [loss ?? start, by.beach]
              : [start ?? end, start ? by.beach : by.space(company.name)];
      return (
        <Paper
          kind={kind}
          turn={turn}
          name={company.name}
          mission={mission}
          day={report.day}
          issue={issue}
          photo={photo}
          by={whose}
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

import { missionOfReport } from '../../game/company/records.ts';
import { IDLE } from '../../game/company/flightPlan.ts';
import type { Company, FlightReport } from '../../game/company/state.ts';
import type { NewsKind } from '../../text/flight.ts';
import { jobNews } from '../../text/paper.ts';

/** Jobs that are worth a story because of what flies along. */
const CARGO = /^small-(load|experiment)/;
const CAMERA = /camera|photo/;

/** The story that the newspaper makes of a flight, or null if it was an ordinary one. */
export function newsOf(company: Company, report: FlightReport): NewsKind | null {
  const at = company.reports.findIndex(({ craft }) => craft === report.craft);
  const mission = missionOfReport(company, report);
  const { outcome, ending = '', choice, saved } = report;
  if (outcome === 'lost') {
    if (choice === IDLE) return 'asleep';
    return ['fireball', 'breakup', 'burst'].includes(ending) ? 'lost' : 'quiet';
  }
  if (outcome === 'success' && at === 0) return 'first';
  if (choice === IDLE) return 'asleep';
  if (outcome !== 'success') return null;
  if (saved) return 'saved';
  if (mission.startsWith('bet-') || mission in jobNews) return 'photo';
  const before = company.reports
    .slice(0, at)
    .filter((one) => one.outcome === 'success')
    .map((one) => missionOfReport(company, one));
  if (CAMERA.test(mission) && !before.some((one) => CAMERA.test(one))) return 'photo';
  return CARGO.test(mission) && !before.some((one) => CARGO.test(one)) ? 'cargo' : null;
}

/** How many papers there have been before this one, and how many with the same kind of story. */
export function issueOf(
  company: Company,
  report: FlightReport,
): { readonly issue: number; readonly turn: number } {
  const at = company.reports.findIndex(({ craft }) => craft === report.craft);
  const kind = newsOf(company, report);
  const before = company.reports.slice(0, at).map((one) => newsOf(company, one));
  return {
    issue: before.filter((one) => one !== null).length,
    turn: before.filter((one) => one === kind).length,
  };
}

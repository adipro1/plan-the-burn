import { findMission } from '../../data/company/missions.ts';
import { TROUBLES } from '../../data/company/troubles.ts';
import { massOf, needsFor } from '../../game/company/design.ts';
import type { Company, FlightPlan, FlightReport } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { type Fate, QUIET } from '../../render/land/fate.ts';
import { answerFlight, beginFlight, endFlight } from '../../state/agencyStore.ts';
import { useLand } from '../../state/landStore.ts';
import { LEADERS } from '../../data/company/leaders.ts';
import { agencyText, leaderName } from '../../text/agency.ts';

/** The rented rocket lets go here at the highest. A satellite climbs further by itself, km. */
const HIGHEST_DROP = 700;
const DROP_FOR_ENGINES = 500;

/** The dice and the answer of the craft that a report is about. */
export const planOf = (company: Company | null, report: FlightReport | undefined) =>
  company?.crafts.find((one) => one.id === report?.craft)?.flight ?? null;

function fateOf(plan: FlightPlan | null, report: FlightReport): Fate {
  const trouble = plan?.trouble ?? null;
  if (!plan || trouble === null || !(trouble in TROUBLES))
    return { ...QUIET, ending: report.ending ?? 'signal', fault: plan?.fault?.kind ?? null };
  return {
    trouble,
    answered: plan.choice !== null,
    ending: plan.choice === null ? 'signal' : (report.ending ?? 'signal'),
    fault: plan.fault?.kind ?? null,
  };
}

/** Works out the flight and brings the rocket to the pad. */
export function watch(stage: LandStage): void {
  const flight = begin();
  if (!flight) return;
  const { next, report, craft, design, cargo, payload, height } = flight;
  useLand.setState({ outcome: report.outcome, asking: false, flightMood: 'waiting' });
  stage.prepare(
    payload,
    height,
    [design.body, ...Object.values(design.parts), ...(craft.pink ? ['pink'] : [])],
    cargo !== undefined,
    fateOf(planOf(next, report), report),
    // The first launch is the lesson. Later ones have a day of their own, by their number.
    next.reports.length > 1 ? (next.reports.length * 0.618034) % 1 : null,
  );
}

/** Goes straight to the result. The climb is worked out all the same: the hunt shows its data. */
export function tell(stage: LandStage): void {
  const flight = begin();
  if (!flight) return;
  stage.figure(flight.payload, flight.height);
  endFlight();
}

function begin() {
  const next = beginFlight(true);
  if (!next) return null;
  const report = next.reports.at(-1);
  const craft = next.crafts.find((one) => one.id === report?.craft);
  const design = next.designs.find((one) => one.id === craft?.design);
  const contract = next.contracts.find((one) => one.id === craft?.contract);
  if (!craft || !design || !contract || !report) {
    endFlight();
    return null;
  }
  // Each of several satellites for one job has a height of its own.
  const { altitude, cargo } = needsFor(contract, craft.leg);
  const { deltaV } = findMission(contract.mission);
  const payload = massOf(design, cargo);
  const height = deltaV === null ? Math.min(altitude, HIGHEST_DROP) : DROP_FOR_ENGINES;
  return { next, report, craft, design, cargo, payload, height };
}

/** Saves an answer and lets the film go on with what comes of it. */
export function answer(stage: LandStage, key: string): void {
  const after = answerFlight(key);
  const report = after?.reports.at(-1);
  if (!report) return;
  useLand.setState({ outcome: report.outcome });
  stage.decide(fateOf(planOf(after, report), report));
}

/** Who speaks from mission control: its leader, or Toni as long as there is none. */
export function speaker(company: Company): { portrait: string; name: string; short: string } {
  const person = company.teams.operations.leader?.person;
  const portrait = person === undefined ? undefined : LEADERS[person]?.portrait;
  if (person === undefined || portrait === undefined)
    return { portrait: 'toni', name: agencyText.toni, short: agencyText.toni };
  const name = leaderName(person);
  return { portrait, name, short: name.split(' ')[0] ?? name };
}

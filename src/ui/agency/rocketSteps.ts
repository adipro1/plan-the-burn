import { BUILDINGS, HEADLAND } from '../../data/company/buildings.ts';
import { FIRST_ROCKET_JOB, type Step } from '../../game/company/guide.ts';
import { placeBuilding } from '../../game/company/land.ts';
import { crewPrice, saveRocketDraft, taskOf } from '../../game/company/rocket/agency.ts';
import { firingChoice } from '../../game/company/rocket/firing.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import { drawingForJob } from '../../game/company/rocket/workshop.ts';
import type { Company } from '../../game/company/state.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { fireOwn, launchOwn, rollOutOwn } from '../../state/ownFlight.ts';
import { chapterTwoText as text } from '../../text/chapter-two.ts';
import { rocketText } from '../../text/rocket.ts';
import { climbed, million, pay } from '../format.ts';

export const rocketName = (company: Company): string =>
  hangarOf(company).rocket?.name || text.nameless;

/** What the last firing has shown, or else how the way to the pad or to the stand is. */
function aboutStand(company: Company): string {
  const last = hangarOf(company).rocket?.firings?.at(-1);
  if (last) {
    const { known, faults, fault } = text.fire;
    if (last.end === 'found') return known.found(faults[last.found[0] ?? ''] ?? fault);
    return last.broke ? known.broke : known[last.end];
  }
  return firingChoice(company)?.first ? text.fire.first : text.rollOut.about;
}

/** What Toni says about the own rocket, with its name and the real prices. Null for other steps. */
export function rocketWords(
  step: Step,
  company: Company,
): { readonly text: string; readonly about: string; readonly button: string } | null {
  switch (step.kind) {
    case 'pad':
      return { ...text.pad, button: text.pad.button(million(BUILDINGS.pad[1].cost)) };
    case 'rocket': {
      const { first, again, job, higher } = text.rocket;
      const { button } = text.rocket;
      if (step.why === 'job') {
        const { pay: brings } = taskOf(company, FIRST_ROCKET_JOB);
        return { text: job.text, about: job.about(million(brings)), button };
      }
      const last = hangarOf(company).reports.at(-1);
      if (step.why === 'again' && last)
        return { text: again.text, about: text.lessons[last.end], button };
      if (step.why === 'higher' && last) {
        // Whoever has been in the larger hall since then knows that it is about the rocket now.
        const tried = last.job === null;
        return {
          text: higher.text,
          about: tried ? higher.tried(climbed(hangarOf(company).highest)) : higher.about,
          button,
        };
      }
      const working = company.buildings.some(({ kind, works }) => kind === 'pad' && works);
      return { text: first.text, about: working ? first.meanwhile : first.about, button };
    }
    case 'enlarge': {
      if (!step.why) return null;
      const { title, text: about, button } = text.dream;
      return { text: title, about, button };
    }
    case 'fire':
    case 'roll-out': {
      const { button } = step.kind === 'fire' ? text.fire : text.rollOut;
      return { text: text.rollOut.text(rocketName(company)), about: aboutStand(company), button };
    }
    case 'launch': {
      const { about, button } = text.launch;
      return {
        text: text.launch.text(rocketName(company)),
        about: about(pay(crewPrice(company))),
        button,
      };
    }
    default:
      return null;
  }
}

export const buildPad = (): boolean => doIt(placeBuilding('pad', HEADLAND));

/** Opens the drawing board, for a client if there is one. */
export function toRocketWorkshop(company: Company, job: string | null): void {
  if (!hangarOf(company).rocket)
    doIt(saveRocketDraft(drawingForJob(company, rocketText.names, job)));
  open('rocket');
}

/** What the golden button does for the own rocket. Null for other steps. */
export function rocketAction(step: Step, company: Company): (() => void) | null {
  switch (step.kind) {
    case 'pad':
      return () => void (buildPad() && open(null));
    case 'rocket':
      return () =>
        toRocketWorkshop(
          company,
          step.why === 'job'
            ? FIRST_ROCKET_JOB
            : step.why === 'higher'
              ? null
              : (hangarOf(company).draft?.job ?? null),
        );
    case 'fire':
      return () => void fireOwn('normal');
    case 'roll-out':
      return () => void rollOutOwn();
    case 'launch':
      return () => {
        open(null);
        launchOwn();
      };
    default:
      return null;
  }
}

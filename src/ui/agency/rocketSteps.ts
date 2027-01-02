import { INVESTORS } from '../../data/company/moonwalk.ts';
import { answerInvestors } from '../../game/company/moonway.ts';
import { BUILDINGS, HEADLAND } from '../../data/company/buildings.ts';
import type { Step } from '../../game/company/guide.ts';
import { placeBuilding } from '../../game/company/land.ts';
import { ESCAPE_TEST } from '../../data/company/capsules.ts';
import { quietUntil } from '../../game/company/astronauts/crew.ts';
import { beginChoice } from '../../game/company/astronauts/choose.ts';
import {
  crewPrice,
  saveRocketDraft,
  seatsToFill,
  taskOf,
} from '../../game/company/rocket/agency.ts';
import { firingChoice } from '../../game/company/rocket/firing.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import { drawingForJob } from '../../game/company/rocket/workshop.ts';
import type { Company } from '../../game/company/state.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { fireOwn, launchOwn, rollOutOwn, tryEscapeOwn } from '../../state/ownFlight.ts';
import { chapterThreeText } from '../../text/chapter-three.ts';
import { chapterTwoText as text } from '../../text/chapter-two.ts';
import { europaLandText } from '../../text/europa-land.ts';
import { marsWayText } from '../../text/mars-way.ts';
import { DUMMY } from '../../text/home.ts';
import { rocketText } from '../../text/rocket.ts';
import { million, monthDay, pay } from '../format.ts';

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
    case 'wait': {
      if (step.why !== 'quiet') return null;
      const { text: line, about, run } = chapterThreeText.quiet;
      return {
        text: line,
        about: about(monthDay(quietUntil(company) ?? company.day)),
        button: run,
      };
    }
    case 'pad':
      return { ...text.pad, button: text.pad.button(million(BUILDINGS.pad[1].cost)) };
    case 'rocket': {
      const { button } = text.rocket;
      if (step.why === 'job') {
        const { pay: brings } = taskOf(company, step.job);
        const { text: line, about } = text.rocket.job;
        return { text: line, about: about(million(brings)), button };
      }
      const last = hangarOf(company).reports.at(-1);
      if (step.why === 'again' && last?.phase?.kind === 'crew')
        return {
          text: text.rocket.again.text,
          about:
            chapterThreeText.onceMore[last.phase.plan.lift.how === 'orbit' ? 'capsule' : 'rocket'],
          button,
        };
      if (step.why === 'again' && last?.phase?.kind === 'moonwalk')
        return { text: text.rocket.again.text, about: chapterThreeText.onceMore.moon, button };
      if (step.why === 'again' && last)
        return {
          text: text.rocket.again.text,
          about: last.failures.length > 0 ? text.fault : text.lessons[last.end],
          button,
        };
      // In the weeks after a loss nobody makes a joke of it.
      if (step.why === 'comeback' && quietUntil(company) !== null)
        return { ...chapterThreeText.quiet.cargo, button };
      if (step.why === 'great') {
        const words = text.great[step.job ?? ''];
        return words ? { ...words, button } : null;
      }
      if (step.why !== 'first' && step.why !== 'again')
        return {
          ...{
            ...text.rocket,
            ...chapterThreeText.rocket,
            ...marsWayText.rocket,
            ...europaLandText.rocket,
          }[step.why],
          button,
        };
      const { first } = text.rocket;
      const working = company.buildings.some(({ kind, works }) => kind === 'pad' && works);
      return { text: first.text, about: working ? first.meanwhile : first.about, button };
    }
    case 'fire':
    case 'roll-out': {
      const { button } = step.kind === 'fire' ? text.fire : text.rollOut;
      return { text: text.rollOut.text(rocketName(company)), about: aboutStand(company), button };
    }
    case 'investors': {
      const { text: line, about, button } = chapterThreeText.steps.investors;
      const { lend, back } = INVESTORS;
      return { text: line, about: about(million(lend), million(back)), button };
    }
    case 'escape': {
      const { text: line, about, button } = chapterThreeText.steps.escape;
      const { cost, pay: pays } = ESCAPE_TEST;
      return { text: line, about: about(million(cost), million(pays)), button };
    }
    case 'launch': {
      const { about, button } = text.launch;
      const price = pay(crewPrice(company));
      const { people, dummy } = chapterThreeText.steps;
      if (seatsToFill(company) > 0)
        return {
          text: text.launch.text(rocketName(company)),
          about: people.about(price),
          button: people.button,
        };
      if (hangarOf(company).rocket?.capsule)
        return {
          text: text.launch.text(rocketName(company)),
          about: dummy(DUMMY, price),
          button,
        };
      return {
        text: text.launch.text(rocketName(company)),
        about: about(price),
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
          step.why === 'again' ? (hangarOf(company).draft?.job ?? step.job) : step.job,
        );
    case 'fire':
      return () => void fireOwn('normal');
    case 'roll-out':
      return () => void rollOutOwn();
    case 'launch':
      // Whoever flies is chosen on the morning, and that is where it begins.
      if (seatsToFill(company) > 0) return () => open('crew');
      return () => {
        open(null);
        launchOwn();
      };
    case 'escape':
      return () => void tryEscapeOwn(step.job);
    case 'investors':
      return () => void doIt(answerInvestors(true));
    case 'choose':
      return step.why === 'practise' ? () => open('astronauts') : null;
    case 'astronauts':
      return step.why === 'more'
        ? () => {
            doIt(beginChoice());
            open('astronauts');
          }
        : null;
    default:
      return null;
  }
}

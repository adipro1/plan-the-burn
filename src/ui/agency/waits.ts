import type { Wait } from '../../game/company/skips.ts';
import type { Company } from '../../game/company/state.ts';
import { buildingText, clientName, technologyText, waitText as text } from '../../text/agency.ts';
import { chapterThreeText } from '../../text/chapter-three.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { europaWait } from '../../text/europa-land.ts';
import { marsWayText } from '../../text/mars-way.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import { placeName } from './names.ts';
import { rocketName } from './rocketSteps.ts';

/** Whom a satellite is for, if there is another one around that it could be mixed up with. */
function forWhom(company: Company, id: number | undefined): string | null {
  const around = company.crafts.filter(({ stage }) => stage !== 'gone' && stage !== 'flying');
  const craft = around.find((one) => one.id === id);
  const job = company.contracts.find((one) => one.id === craft?.contract);
  if (!craft || !job || around.length < 2) return null;
  // Three of them are for the same client, but each is for a place of its own.
  return placeName(job, craft.leg) ?? text.client(clientName(job.client));
}

/** A satellite in the middle of a sentence. */
export function satelliteFor(company: Company, id: number | undefined): string {
  const whom = forWhom(company, id);
  return whom === null ? text.satellite : text.satelliteFor(whom);
}

/** What everybody waits for: the sentence, the name of its bar and the date belong to one thing. */
export function waitWords(
  { kind, craft, technology, building, rocket, voyage }: Wait,
  company: Company,
): {
  readonly name: string;
  readonly text: string;
  readonly about?: string;
  readonly day: (date: string) => string;
} {
  const satellite = satelliteFor(company, craft);
  const words = () => {
    switch (kind) {
      case 'making': {
        const stage = company.crafts.find(({ id }) => id === craft)?.stage;
        return stage === 'parts' ? text.parts(forWhom(company, craft)) : text.making(satellite);
      }
      case 'testing':
        return text.testing(satellite);
      case 'rocket':
        return text.rocket(satellite);
      case 'own-rocket':
        return chapterTwoText.waits.building(rocketName(company));
      case 'firing':
        return chapterTwoText.waits.firing(rocketName(company));
      case 'rolling':
        return chapterTwoText.waits.rolling(rocketName(company));
      case 'research':
        return text.research(technologyText(technology ?? '').name);
      case 'works': {
        const site = company.buildings.find(({ id }) => id === building);
        return text.works(buildingText(site?.kind ?? '').name);
      }
      case 'centre':
      case 'place':
        return chapterThreeText.waits[kind];
      case 'voyage': {
        const one = company.mars?.voyages.find(({ id }) => id === voyage);
        return marsWayText.waits.voyage(one?.name ?? '');
      }
      case 'window':
        return marsWayText.waits[hangarOf(company).rocket ? 'window' : 'opens'];
      case 'planets':
      case 'yard':
      case 'picture':
        return marsWayText.waits[kind];
      case 'europa':
        return europaWait(company);
      case 'deadline':
      case 'money':
      case 'mayor':
        return text[kind];
    }
  };
  const about = kind === 'money' ? text.moneyAbout : undefined;
  return {
    name: `wait ${kind} ${String(craft ?? technology ?? building ?? rocket ?? voyage ?? '')}`,
    text: words(),
    ...(about !== undefined && { about }),
    day: text.days[kind],
  };
}

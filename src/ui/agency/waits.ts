import type { Wait } from '../../game/company/skips.ts';
import type { Company, Craft } from '../../game/company/state.ts';
import { buildingText, clientName, technologyText, waitText as text } from '../../text/agency.ts';
import { placeName } from './names.ts';

/**
 * A satellite in the middle of a sentence. Whom it is for is only said when there is another one
 * around that it could be mixed up with.
 */
export function satelliteFor(company: Company, id: number | undefined): string {
  const around = company.crafts.filter(({ stage }) => stage !== 'gone' && stage !== 'flying');
  const craft = around.find((one) => one.id === id);
  if (!craft || around.length < 2) return text.satellite;
  const jobOf = ({ contract }: Craft) => company.contracts.find((one) => one.id === contract);
  const job = jobOf(craft);
  if (!job) return text.satellite;
  // Three of them are for the same client, but each is for a place of its own.
  return text.satelliteFor(placeName(job, craft.leg) ?? text.client(clientName(job.client)));
}

/** What everybody waits for: the sentence, the name of its bar and the date belong to one thing. */
export function waitWords(
  { kind, craft, technology, building }: Wait,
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
        return stage === 'parts' ? text.parts(satellite) : text.making(satellite);
      }
      case 'testing':
        return text.testing(satellite);
      case 'rocket':
        return text.rocket(satellite);
      case 'research':
        return text.research(technologyText(technology ?? '').name);
      case 'works': {
        const site = company.buildings.find(({ id }) => id === building);
        return text.works(buildingText(site?.kind ?? '').name);
      }
      case 'deadline':
      case 'money':
      case 'mayor':
        return text[kind];
    }
  };
  const about = kind === 'money' ? text.moneyAbout : undefined;
  return {
    name: `wait ${kind} ${String(craft ?? technology ?? building ?? '')}`,
    text: words(),
    ...(about !== undefined && { about }),
    day: text.days[kind],
  };
}

import { LEADERS } from '../../data/company/leaders.ts';
import { TONI } from '../../game/company/crew.ts';
import { agencyText, leaderName } from '../../text/agency.ts';

export const nameOfPerson = (person: string): string =>
  person === TONI ? agencyText.toni : (leaderName(person).split(' ')[0] ?? person);
export const portraitOf = (person: string): string => LEADERS[person]?.portrait ?? TONI;

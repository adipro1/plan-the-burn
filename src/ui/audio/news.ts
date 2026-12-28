import { hangarOf } from '../../game/company/rocket/hangar.ts';
import type { Company } from '../../game/company/state.ts';

/** Things that happen to the agency and are worth a sound of their own. */
export type News = 'signed' | 'hired' | 'built' | 'works';

const signed = ({ contracts }: Company) =>
  contracts.filter(({ stage }) => stage === 'signed' || stage === 'done').length;
const people = ({ teams }: Company) =>
  Object.values(teams).reduce((sum, { leader, size }) => sum + size + (leader ? 1 : 0), 0);
const levels = ({ buildings }: Company) => buildings.reduce((sum, { level }) => sum + level, 0);
const works = ({ buildings }: Company) => buildings.filter((one) => one.works !== null).length;

/** What is new between two states of the same agency. */
export function newsOf(before: Company, now: Company): News[] {
  const news: News[] = [];
  if (signed(now) > signed(before)) news.push('signed');
  if (people(now) > people(before)) news.push('hired');
  if (levels(now) > levels(before)) news.push('built');
  if (works(now) > works(before)) news.push('works');
  const [was, is] = [hangarOf(before).rocket?.stage, hangarOf(now).rocket?.stage];
  // A finished rocket is as good as a finished building, and every new stage makes some noise.
  if (is !== was && is === 'ready') news.push('built');
  if (is !== was && (is === 'building' || is === 'firing' || is === 'rolling')) news.push('works');
  return news;
}

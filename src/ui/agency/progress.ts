/** How far something is that has a date, as it was planned and as it has turned out. */
interface Plan {
  /** The day of this plan, and how far the work was then, from 0 to 1. */
  since: number;
  from: number;
  until: number;
  /** Days that have been added to the first plan. */
  late: number;
}

/** Plans outlive the bars that show them, because every screen that opens takes those away. */
const plans = new Map<string, Plan>();

const reached = ({ since, from, until }: Plan, day: number) =>
  until <= since ? 1 : from + ((1 - from) * (Math.min(day, until) - since)) / (until - since);

/**
 * The share that is done, and the share at the end that is there because of a delay. A new date
 * changes how fast the rest goes by, but nothing that was done is ever taken away again.
 */
export function progressOf(
  key: string,
  day: number,
  until: number,
): { readonly done: number; readonly late: number } {
  let plan = plans.get(key);
  // The same place in another game, or a game that was loaded again.
  if (!plan || day < plan.since) plan = { since: day, from: 0, until, late: 0 };
  else if (until !== plan.until)
    plan = {
      since: day,
      from: reached(plan, day),
      until,
      late: Math.max(0, plan.late + until - plan.until),
    };
  plans.set(key, plan);
  const { from, since, late } = plan;
  const days = until - since;
  return {
    done: reached(plan, day),
    late: days <= 0 ? 0 : (1 - from) * Math.min(1, late / days),
  };
}
